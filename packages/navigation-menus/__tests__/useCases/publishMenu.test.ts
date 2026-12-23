import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { Container } from "@webiny/di";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { UpdateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { HookedMenuTreeValidator } from "~tests/helpers/validatorHook.js";
import { validatorHook } from "~tests/helpers/validatorHook.js";
import { groupNode } from "~tests/helpers/menus.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { PublishMenuUseCase } from "~/api/features/PublishMenu/abstractions/index.js";
import { NavigationMenuAfterPublishEventHandler } from "~/api/features/PublishMenu/abstractions/index.js";
import type { NavigationMenuAfterPublishPayload } from "~/api/features/PublishMenu/abstractions/index.js";
import { WriteMenuBySystemUseCase } from "~/api/features/WriteMenuBySystem/abstractions.js";
import { UnpublishMenuUseCase } from "~/api/features/UnpublishMenu/abstractions/index.js";
import { NavigationMenuAfterUnpublishEventHandler } from "~/api/features/UnpublishMenu/abstractions/index.js";
import type { NavigationMenuAfterUnpublishPayload } from "~/api/features/UnpublishMenu/abstractions/index.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

interface Recorded {
    published: NavigationMenuAfterPublishPayload[];
    unpublished: NavigationMenuAfterUnpublishPayload[];
}

const setup = async () => {
    const recorded: Recorded = { published: [], unpublished: [] };

    class AfterPublishHandlerImpl implements NavigationMenuAfterPublishEventHandler.Interface {
        async handle(event: NavigationMenuAfterPublishEventHandler.Event) {
            recorded.published.push(event.payload);
        }
    }
    const AfterPublishHandler = NavigationMenuAfterPublishEventHandler.createImplementation({
        implementation: AfterPublishHandlerImpl,
        dependencies: []
    });

    class AfterUnpublishHandlerImpl implements NavigationMenuAfterUnpublishEventHandler.Interface {
        async handle(event: NavigationMenuAfterUnpublishEventHandler.Event) {
            recorded.unpublished.push(event.payload);
        }
    }
    const AfterUnpublishHandler = NavigationMenuAfterUnpublishEventHandler.createImplementation({
        implementation: AfterUnpublishHandlerImpl,
        dependencies: []
    });

    const { container } = await useHandler({
        register: c => {
            c.register(AfterPublishHandler);
            c.register(AfterUnpublishHandler);
            c.registerDecorator(HookedMenuTreeValidator);
        }
    }).handle();
    const menu = (
        await container.resolve(CreateMenuUseCase).execute({ title: "Main", slug: "main" })
    ).value!.menu;
    return { container, menu, recorded };
};

const revisionIdOf = (menuId: string, version: number): string =>
    `${menuId}#${String(version).padStart(4, "0")}`;

/** Writes a tree straight to the latest draft through the repository layer, skipping editor limits. */
const writeTree = async (
    container: Container,
    menuId: string,
    tree: NavigationMenuNode[]
): Promise<void> => {
    const model = (await container.resolve(GetModelRepository).execute(NAVIGATION_MENU_MODEL_ID))
        .value!;
    const latest = (
        await container
            .resolve(GetLatestRevisionByEntryIdRepository)
            .execute<NavigationMenuValues>(model, { id: menuId })
    ).value!;
    const values = container
        .resolve(NavigationMenuTransformer)
        .toUpdateValues({ nodes: FlatNodes.flatten(tree) }, latest.values);
    const { entry } = (
        await container
            .resolve(UpdateEntryDataFactory)
            .create<NavigationMenuValues>(model, { values }, latest)
    ).value!;
    const updated = await container.resolve(UpdateEntryRepository).execute(model, entry);
    expect(updated.isOk()).toBe(true);
};

describe("PublishMenuUseCase", () => {
    beforeEach(() => {
        validatorHook.beforeNext = null;
    });

    it("publishes a draft and reports it as the published revision", async () => {
        const { container, menu, recorded } = await setup();
        const token = await tokenOf(container, menu.menuId);

        const result = await container
            .resolve(PublishMenuUseCase)
            .execute({ revisionId: menu.id, token });

        expect(result.isOk()).toBe(true);
        expect(result.value!.menu.status).toBe("published");
        expect(result.value!.menu.locked).toBe(true);

        const details = (await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId }))
            .value!;
        expect(details.publishedRevisionId).toBe(menu.id);
        expect(details.menu.status).toBe("published");

        expect(recorded.published).toHaveLength(1);
        expect(recorded.published[0].origin).toBe("editor");
        expect(recorded.published[0].isRollback).toBe(false);
        expect(recorded.published[0].menu.id).toBe(menu.id);
    });

    it("publishes with the token returned by an update and returns a fresh token", async () => {
        const { container, menu } = await setup();
        const updated = await container.resolve(UpdateMenuUseCase).execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId),
            title: "Changed"
        });
        expect(updated.isOk()).toBe(true);

        const result = await container
            .resolve(PublishMenuUseCase)
            .execute({ revisionId: menu.id, token: updated.value!.token });

        expect(result.isOk()).toBe(true);
        expect(result.value!.token.publishedRevisionId).toBe(menu.id);
        expect(result.value!.token).toEqual(await tokenOf(container, menu.menuId));
    });

    it("keeps the newer latest revision in the token when an older one is published", async () => {
        const { container, menu } = await setup();
        const publish = container.resolve(PublishMenuUseCase);
        await publish.execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        const second = await container.resolve(UpdateMenuUseCase).execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId),
            title: "Second"
        });
        await publish.execute({ revisionId: second.value!.menu.id, token: second.value!.token });

        const rollback = await publish.execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        expect(rollback.isOk()).toBe(true);
        expect(rollback.value!.token.latestRevisionId).toBe(revisionIdOf(menu.menuId, 2));
        expect(rollback.value!.token.publishedRevisionId).toBe(menu.id);
    });

    it("fails with a stale token and writes nothing", async () => {
        const { container, menu, recorded } = await setup();
        const staleToken = await tokenOf(container, menu.menuId);
        await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token: staleToken, title: "Changed" });

        const result = await container
            .resolve(PublishMenuUseCase)
            .execute({ revisionId: menu.id, token: staleToken });

        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/Stale");
        const changed = (await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId }))
            .value!;
        expect(result.error!.data).toEqual({
            cause: "editor",
            savedBy: changed.menu.savedBy.displayName,
            savedOn: changed.menu.savedOn
        });
        expect(recorded.published).toHaveLength(0);
        const details = (await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId }))
            .value!;
        expect(details.publishedRevisionId).toBeNull();
    });

    it("refuses a publish when a sync wrote the menu after the token check", async () => {
        const { container, menu, recorded } = await setup();
        const token = await tokenOf(container, menu.menuId);
        // Its writes leave the read cache of the container under test alone.
        const other = await useHandler().handle();
        validatorHook.beforeNext = async () => {
            const synced = await other.container.resolve(WriteMenuBySystemUseCase).execute({
                menuId: menu.menuId,
                systemStamp: "stamp-1",
                content: {
                    tree: [groupNode("node-synced")],
                    base: { revisionId: menu.id, savedOn: menu.savedOn }
                }
            });
            expect(synced.isOk()).toBe(true);
        };

        const result = await container
            .resolve(PublishMenuUseCase)
            .execute({ revisionId: menu.id, token });

        expect(result.error).toMatchObject({
            code: "NavigationMenus/Menu/Stale",
            data: { cause: "sync" }
        });
        expect(recorded.published).toHaveLength(0);
        const stored = await other.container
            .resolve(GetMenuUseCase)
            .execute({ menuId: menu.menuId });
        expect(stored.value!.publishedRevisionId).toBeNull();
    });

    it("flags a rollback when an older revision is published", async () => {
        const { container, menu, recorded } = await setup();
        const publish = container.resolve(PublishMenuUseCase);
        const update = container.resolve(UpdateMenuUseCase);

        const first = await publish.execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        expect(first.isOk()).toBe(true);
        recorded.published.length = 0;

        const second = await update.execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId),
            title: "Second"
        });
        expect(second.isOk()).toBe(true);
        const revision2 = revisionIdOf(menu.menuId, 2);
        expect(second.value!.menu.id).toBe(revision2);

        const publishTwo = await publish.execute({
            revisionId: revision2,
            token: await tokenOf(container, menu.menuId)
        });
        expect(publishTwo.isOk()).toBe(true);
        expect(recorded.published).toHaveLength(1);
        expect(recorded.published[0].isRollback).toBe(false);

        const details = (await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId }))
            .value!;
        expect(details.publishedRevisionId).toBe(revision2);
        const firstRevision = (
            await container
                .resolve(GetMenuUseCase)
                .execute({ menuId: menu.menuId, revision: menu.id })
        ).value!;
        expect(firstRevision.menu.status).not.toBe("published");

        const rollback = await publish.execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        expect(rollback.isOk()).toBe(true);
        expect(recorded.published).toHaveLength(2);
        expect(recorded.published[1].isRollback).toBe(true);
        expect(recorded.published[1].menu.id).toBe(menu.id);
    });

    it("returns the menu without an event when the revision is already published", async () => {
        const { container, menu, recorded } = await setup();
        const publish = container.resolve(PublishMenuUseCase);
        await publish.execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        recorded.published.length = 0;

        const again = await publish.execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        expect(again.isOk()).toBe(true);
        expect(again.value!.menu.status).toBe("published");
        expect(recorded.published).toHaveLength(0);
    });

    it("requires a token", async () => {
        const { container, menu } = await setup();

        const result = await container.resolve(PublishMenuUseCase).execute({ revisionId: menu.id });
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
    });

    it("rejects a malformed revision id and an unknown revision", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        const publish = container.resolve(PublishMenuUseCase);

        const malformed = await publish.execute({ revisionId: menu.menuId, token });
        expect(malformed.error!.code).toBe("NavigationMenus/Menu/ValidationError");

        const missing = await publish.execute({
            revisionId: revisionIdOf(menu.menuId, 7),
            token
        });
        expect(missing.error!.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("fails without publish permission", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        const { container: denied } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "rwd", pw: "u" }]
        }).handle();

        const result = await denied
            .resolve(PublishMenuUseCase)
            .execute({ revisionId: menu.id, token });
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("publishes a revision deeper than ten levels", async () => {
        const { container, menu } = await setup();
        let nested = groupNode("node-000015");
        for (let depth = 14; depth >= 1; depth--) {
            nested = groupNode(`node-0000${String(depth).padStart(2, "0")}`, [nested]);
        }
        await writeTree(container, menu.menuId, [nested]);

        const result = await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        expect(result.isOk()).toBe(true);
        expect(result.value!.menu.status).toBe("published");
    });

    it("rejects a structurally invalid tree", async () => {
        const { container, menu } = await setup();
        await writeTree(container, menu.menuId, [groupNode("bad id")]);

        const result = await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
    });
});

describe("UnpublishMenuUseCase", () => {
    it("unpublishes the published revision", async () => {
        const { container, menu, recorded } = await setup();
        await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });

        const result = await container.resolve(UnpublishMenuUseCase).execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId)
        });

        expect(result.isOk()).toBe(true);
        expect(result.value!.menu.status).toBe("unpublished");
        const details = (await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId }))
            .value!;
        expect(details.publishedRevisionId).toBeNull();
        expect(recorded.unpublished).toHaveLength(1);
        expect(recorded.unpublished[0].menu.id).toBe(menu.id);
    });

    it("returns a token with no published revision after unpublishing", async () => {
        const { container, menu } = await setup();
        await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });

        const result = await container.resolve(UnpublishMenuUseCase).execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId)
        });
        expect(result.value!.token.publishedRevisionId).toBeNull();
        expect(result.value!.token).toEqual(await tokenOf(container, menu.menuId));
    });

    it("unpublishes a published revision that is not the latest", async () => {
        const { container, menu } = await setup();
        await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        await container.resolve(UpdateMenuUseCase).execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId),
            title: "Second"
        });

        const result = await container.resolve(UnpublishMenuUseCase).execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId)
        });

        expect(result.isOk()).toBe(true);
        expect(result.value!.menu.id).toBe(menu.id);
        expect(result.value!.menu.version).toBe(1);
        expect(result.value!.menu.status).toBe("unpublished");
        const details = (await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId }))
            .value!;
        expect(details.publishedRevisionId).toBeNull();
        expect(details.menu.id).toBe(revisionIdOf(menu.menuId, 2));
    });

    it("reports a stale token before the not published check", async () => {
        const { container, menu } = await setup();
        await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        const firstToken = await tokenOf(container, menu.menuId);
        const unpublish = container.resolve(UnpublishMenuUseCase);
        expect((await unpublish.execute({ menuId: menu.menuId, token: firstToken })).isOk()).toBe(
            true
        );

        const stale = await unpublish.execute({ menuId: menu.menuId, token: firstToken });
        expect(stale.error!.code).toBe("NavigationMenus/Menu/Stale");
        expect(stale.error!.data).toEqual({ cause: "publish" });

        const fresh = await unpublish.execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId)
        });
        expect(fresh.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const freshError = fresh.error as NavigationMenuValidationError;
        expect(freshError.data.issues[0].message).toBe("Menu is not published.");
    });

    it("fails when the menu is not published", async () => {
        const { container, menu, recorded } = await setup();

        const result = await container.resolve(UnpublishMenuUseCase).execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId)
        });
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const error = result.error as NavigationMenuValidationError;
        expect(error.data.issues[0].message).toBe("Menu is not published.");
        expect(recorded.unpublished).toHaveLength(0);
    });

    it("fails a second time after unpublishing", async () => {
        const { container, menu } = await setup();
        await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        const unpublish = container.resolve(UnpublishMenuUseCase);
        await unpublish.execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId)
        });

        const again = await unpublish.execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId)
        });
        expect(again.error!.code).toBe("NavigationMenus/Menu/ValidationError");
    });

    it("fails with a stale token", async () => {
        const { container, menu, recorded } = await setup();
        await container.resolve(PublishMenuUseCase).execute({
            revisionId: menu.id,
            token: await tokenOf(container, menu.menuId)
        });
        const staleToken = await tokenOf(container, menu.menuId);
        await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token: staleToken, title: "Changed" });

        const result = await container
            .resolve(UnpublishMenuUseCase)
            .execute({ menuId: menu.menuId, token: staleToken });
        expect(result.error!.code).toBe("NavigationMenus/Menu/Stale");
        expect(recorded.unpublished).toHaveLength(0);
    });

    it("fails with publish permission only", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        const { container: denied } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "rwd", pw: "p" }]
        }).handle();

        const result = await denied
            .resolve(UnpublishMenuUseCase)
            .execute({ menuId: menu.menuId, token });
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});
