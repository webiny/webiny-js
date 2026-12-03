import { describe, it, expect } from "vitest";
import { z } from "zod";
import type { Container } from "@webiny/di";
import { NavigationNodeType } from "@webiny/api-core/features/navigationMenus/index.js";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions.js";
import { PublishMenuUseCase } from "~/api/features/PublishMenu/abstractions.js";
import { ListMenuRevisionsUseCase } from "~/api/features/ListMenuRevisions/abstractions.js";
import {
    DeleteMenuUseCase,
    NavigationMenuAfterDeleteEventHandler
} from "~/api/features/DeleteMenu/abstractions.js";
import type { NavigationMenuAfterDeletePayload } from "~/api/features/DeleteMenu/abstractions.js";
import {
    DeleteMenuRevisionUseCase,
    NavigationMenuRevisionAfterDeleteEventHandler
} from "~/api/features/DeleteMenuRevision/abstractions.js";
import type { NavigationMenuRevisionAfterDeletePayload } from "~/api/features/DeleteMenuRevision/abstractions.js";
import { DeleteMenuRepository } from "~/api/features/DeleteMenu/abstractions.js";
import { NavigationMenuHasCopiesError } from "~/api/domain/errors.js";
import { MenuGroupRepository } from "~/api/features/MenuGroups/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";

class WatchedNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "watched";
    public readonly label = "Watched";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = z.object({ ids: z.array(z.string()) }).strict();
    public titleRequired() {
        return false;
    }
    public allowsChildren() {
        return true;
    }
    public watchIds(node: NavigationMenuNode) {
        return (node.data as { ids: string[] }).ids;
    }
    public async resolve(nodes: NavigationMenuNode[]) {
        return nodes.map(node => ({ nodeId: node.id, live: true }));
    }
}
const WatchedNodeType = NavigationNodeType.createImplementation({
    implementation: WatchedNodeTypeImpl,
    dependencies: []
});

const watchedNode = (id: string, ids: string[]): NavigationMenuNode => ({
    id,
    type: "watched",
    title: id,
    data: { ids },
    extensions: {},
    children: []
});

interface Recorded {
    menuDeleted: NavigationMenuAfterDeletePayload[];
    revisionDeleted: NavigationMenuRevisionAfterDeletePayload[];
}

const setup = async (permissions?: Parameters<typeof useHandler>[0]) => {
    const recorded: Recorded = { menuDeleted: [], revisionDeleted: [] };

    class AfterDeleteHandlerImpl implements NavigationMenuAfterDeleteEventHandler.Interface {
        async handle(event: NavigationMenuAfterDeleteEventHandler.Event) {
            recorded.menuDeleted.push(event.payload);
        }
    }
    const AfterDeleteHandler = NavigationMenuAfterDeleteEventHandler.createImplementation({
        implementation: AfterDeleteHandlerImpl,
        dependencies: []
    });

    class RevisionAfterDeleteHandlerImpl
        implements NavigationMenuRevisionAfterDeleteEventHandler.Interface
    {
        async handle(event: NavigationMenuRevisionAfterDeleteEventHandler.Event) {
            recorded.revisionDeleted.push(event.payload);
        }
    }
    const RevisionAfterDeleteHandler =
        NavigationMenuRevisionAfterDeleteEventHandler.createImplementation({
            implementation: RevisionAfterDeleteHandlerImpl,
            dependencies: []
        });

    const { container } = await useHandler({
        ...permissions,
        register: c => {
            c.register(AfterDeleteHandler);
            c.register(RevisionAfterDeleteHandler);
        }
    }).handle();
    return { container: container as Container, recorded };
};

const tokenOf = async (container: Container, menuId: string): Promise<MenuEditToken> => {
    return (await container.resolve(GetMenuUseCase).execute({ menuId })).value!.token;
};

const createMenu = async (container: Container, slug = "main") => {
    return (await container.resolve(CreateMenuUseCase).execute({ title: "Main", slug })).value!
        .menu;
};

const publish = async (container: Container, menuId: string, revisionId: string) => {
    const token = await tokenOf(container, menuId);
    const result = await container.resolve(PublishMenuUseCase).execute({ revisionId, token });
    expect(result.isOk()).toBe(true);
};

/** Updating a published menu creates revision 2. */
const createRevision2 = async (container: Container, menuId: string) => {
    const token = await tokenOf(container, menuId);
    const result = await container
        .resolve(UpdateMenuUseCase)
        .execute({ menuId, token, title: "Second" });
    expect(result.isOk()).toBe(true);
    return result.value!.menu;
};

describe("DeleteMenuUseCase", () => {
    it("deletes a root without copies: menu, settings record and group are gone", async () => {
        const { container, recorded } = await setup();
        const menu = await createMenu(container);

        const result = await container.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.isOk()).toBe(true);

        const get = await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId });
        expect(get.isFail()).toBe(true);
        expect(get.error!.code).toBe("NAVIGATION_MENU_NOT_FOUND");
        expect((await container.resolve(MenuSettingsRecordRepository).get(menu.menuId)).value).toBe(
            null
        );
        expect((await container.resolve(MenuGroupRepository).get(menu.menuId)).value).toBe(null);

        expect(recorded.menuDeleted).toEqual([
            { menuId: menu.menuId, groupId: menu.menuId, wasRoot: true }
        ]);

        const reused = await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Again", slug: "main" });
        expect(reused.isOk()).toBe(true);
    });

    it("removes every revision of a menu with two revisions", async () => {
        const { container } = await setup();
        const menu = await createMenu(container);
        await publish(container, menu.menuId, menu.id);
        await createRevision2(container, menu.menuId);

        const result = await container.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.isOk()).toBe(true);

        const revisions = await container.resolve(ListMenuRevisionsUseCase).execute(menu.menuId);
        expect(revisions.isFail()).toBe(true);
        expect(revisions.error!.code).toBe("NAVIGATION_MENU_NOT_FOUND");
    });

    it("deletes a published menu", async () => {
        const { container } = await setup();
        const menu = await createMenu(container);
        await publish(container, menu.menuId, menu.id);

        const result = await container.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.isOk()).toBe(true);
        const get = await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId });
        expect(get.isFail()).toBe(true);
    });

    it("fails with copies and deletes nothing", async () => {
        const { container, recorded } = await setup();
        const menu = await createMenu(container);
        await container
            .resolve(MenuSettingsRecordRepository)
            .create({ menuId: "copy-1-abc", groupId: menu.menuId, editorWatchIds: [] });

        const result = await container.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NAVIGATION_MENU_HAS_COPIES");
        expect((result.error as NavigationMenuHasCopiesError).data.copyIds).toContain("copy-1-abc");

        expect(
            (await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId })).isOk()
        ).toBe(true);
        expect((await container.resolve(MenuGroupRepository).get(menu.menuId)).value).not.toBe(
            null
        );
        expect(
            (await container.resolve(MenuSettingsRecordRepository).get(menu.menuId)).value
        ).not.toBe(null);
        expect(recorded.menuDeleted).toHaveLength(0);
    });

    it("retries a half-done delete: entry gone, record and group left", async () => {
        const { container, recorded } = await setup();
        const menu = await createMenu(container);
        expect((await container.resolve(DeleteMenuRepository).execute(menu.menuId)).isOk()).toBe(
            true
        );

        const result = await container.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.isOk()).toBe(true);

        expect((await container.resolve(MenuSettingsRecordRepository).get(menu.menuId)).value).toBe(
            null
        );
        expect((await container.resolve(MenuGroupRepository).get(menu.menuId)).value).toBe(null);
        expect(recorded.menuDeleted).toHaveLength(1);
        const reused = await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Again", slug: "main" });
        expect(reused.isOk()).toBe(true);
    });

    it("retries a half-done delete: entry and group gone, record left", async () => {
        const { container } = await setup();
        const menu = await createMenu(container);
        await container.resolve(DeleteMenuRepository).execute(menu.menuId);
        await container.resolve(MenuGroupRepository).delete(menu.menuId);

        const result = await container.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.isOk()).toBe(true);
        expect((await container.resolve(MenuSettingsRecordRepository).get(menu.menuId)).value).toBe(
            null
        );
    });

    it("deletes a half-created menu whose settings record is missing", async () => {
        const { container, recorded } = await setup();
        const menu = await createMenu(container);
        await container.resolve(MenuSettingsRecordRepository).delete(menu.menuId);

        const result = await container.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.isOk()).toBe(true);

        const get = await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId });
        expect(get.error!.code).toBe("NAVIGATION_MENU_NOT_FOUND");
        expect((await container.resolve(MenuGroupRepository).get(menu.menuId)).value).toBeNull();
        expect(recorded.menuDeleted).toEqual([
            { menuId: menu.menuId, groupId: menu.menuId, wasRoot: true }
        ]);
        const reused = await container
            .resolve(CreateMenuUseCase)
            .execute({ title: "Again", slug: "main" });
        expect(reused.isOk()).toBe(true);
    });

    it("deletes a half-created menu whose group and settings record are both missing", async () => {
        const { container } = await setup();
        const menu = await createMenu(container);
        await container.resolve(MenuSettingsRecordRepository).delete(menu.menuId);
        await container.resolve(MenuGroupRepository).delete(menu.menuId);

        const result = await container.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.isOk()).toBe(true);
        const get = await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId });
        expect(get.error!.code).toBe("NAVIGATION_MENU_NOT_FOUND");
    });

    it("fails with not found when nothing exists any more", async () => {
        const { container } = await setup();
        const menu = await createMenu(container);
        await container.resolve(DeleteMenuUseCase).execute(menu.menuId);

        const result = await container.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.error!.code).toBe("NAVIGATION_MENU_NOT_FOUND");
    });

    it("fails for an unknown menu", async () => {
        const { container } = await setup();
        const result = await container.resolve(DeleteMenuUseCase).execute("missing-menu");
        expect(result.error!.code).toBe("NAVIGATION_MENU_NOT_FOUND");
    });

    it("fails without delete permission and deletes nothing", async () => {
        const { container } = await setup();
        const menu = await createMenu(container);
        const { container: restricted } = await setup({
            permissions: [{ name: "navigationMenus.menu", rwd: "rw", pw: "pu" }]
        });
        const result = await restricted.resolve(DeleteMenuUseCase).execute(menu.menuId);
        expect(result.error!.code).toBe("NAVIGATION_MENU_NOT_AUTHORIZED");
        expect(
            (await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId })).isOk()
        ).toBe(true);
    });
});

describe("DeleteMenuRevisionUseCase", () => {
    it("rejects the published revision", async () => {
        const { container, recorded } = await setup();
        const menu = await createMenu(container);
        await publish(container, menu.menuId, menu.id);
        await createRevision2(container, menu.menuId);

        const result = await container.resolve(DeleteMenuRevisionUseCase).execute(menu.id);
        expect(result.error!.code).toBe("NAVIGATION_MENU_PUBLISHED_REVISION_DELETE");
        expect(recorded.revisionDeleted).toHaveLength(0);
    });

    it("deletes draft revision 2; revision 1 is latest again and still published", async () => {
        const { container, recorded } = await setup();
        const menu = await createMenu(container);
        await publish(container, menu.menuId, menu.id);
        const revision2 = await createRevision2(container, menu.menuId);
        expect(revision2.version).toBe(2);

        const result = await container.resolve(DeleteMenuRevisionUseCase).execute(revision2.id);
        expect(result.isOk()).toBe(true);

        const details = (await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId }))
            .value!;
        expect(details.menu.version).toBe(1);
        expect(details.publishedRevisionId).toBe(menu.id);
        expect(details.token.latestRevisionId).toBe(menu.id);

        const revisions = (await container.resolve(ListMenuRevisionsUseCase).execute(menu.menuId))
            .value!;
        expect(revisions.map(r => r.version)).toEqual([1]);
        expect(recorded.revisionDeleted).toEqual([
            { menuId: menu.menuId, revisionId: revision2.id }
        ]);
    });

    it("rejects the only revision", async () => {
        const { container } = await setup();
        const menu = await createMenu(container);
        const result = await container.resolve(DeleteMenuRevisionUseCase).execute(menu.id);
        expect(result.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");
    });

    it("recomputes the editor watch ids when the latest revision is deleted", async () => {
        const { container } = await useHandler({
            register: c => c.register(WatchedNodeType)
        }).handle();
        const menu = (
            await container.resolve(CreateMenuUseCase).execute({
                title: "Main",
                slug: "main",
                tree: [watchedNode("node-aaaaaa", ["a"])]
            })
        ).value!.menu;
        await publish(container, menu.menuId, menu.id);
        const update = await container.resolve(UpdateMenuUseCase).execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId),
            tree: [watchedNode("node-bbbbbb", ["b"])]
        });
        expect(update.isOk()).toBe(true);
        const settings = container.resolve(MenuSettingsRecordRepository);
        expect((await settings.get(menu.menuId)).value!.editorWatchIds).toEqual(["b"]);

        const result = await container
            .resolve(DeleteMenuRevisionUseCase)
            .execute(update.value!.menu.id);
        expect(result.isOk()).toBe(true);
        expect((await settings.get(menu.menuId)).value!.editorWatchIds).toEqual(["a"]);
    });

    it("rejects a malformed revision id and an unknown revision", async () => {
        const { container } = await setup();
        const menu = await createMenu(container);
        const malformed = await container.resolve(DeleteMenuRevisionUseCase).execute("nope");
        expect(malformed.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");
        const unknown = await container
            .resolve(DeleteMenuRevisionUseCase)
            .execute(`${menu.menuId}#0009`);
        expect(unknown.error!.code).toBe("NAVIGATION_MENU_NOT_FOUND");
    });

    it("fails without delete permission", async () => {
        const { container: restricted } = await setup({
            permissions: [{ name: "navigationMenus.menu", rwd: "rw", pw: "pu" }]
        });
        const result = await restricted.resolve(DeleteMenuRevisionUseCase).execute("abc#0001");
        expect(result.error!.code).toBe("NAVIGATION_MENU_NOT_AUTHORIZED");
    });
});
