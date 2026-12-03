import { describe, it, expect } from "vitest";
import { z } from "zod";
import type { Container } from "@webiny/di";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { GetLatestRevisionByEntryIdRepository } from "@webiny/api-headless-cms/features/contentEntry/GetLatestRevisionByEntryId/index.js";
import { PublishEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import {
    CreatePublishEntryDataFactory,
    UpdateEntryDataFactory
} from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import { NavigationNodeType } from "@webiny/api-core/features/navigationMenus/index.js";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import type { NavigationMenu, NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import type { MenuEditToken } from "~/api/domain/MenuEditToken.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";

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

const groupNode = (id: string, children: NavigationMenuNode[] = []): NavigationMenuNode => ({
    id,
    type: "group",
    title: id,
    data: {},
    extensions: {},
    children
});

const tokenOf = async (container: Container, menuId: string): Promise<MenuEditToken> => {
    return (await container.resolve(GetMenuUseCase).execute({ menuId })).value!.token;
};

const setup = async (register?: (container: Container) => void) => {
    const { container } = await useHandler({ register }).handle();
    const menu = (
        await container.resolve(CreateMenuUseCase).execute({ title: "Main", slug: "main" })
    ).value!.menu;
    return { container, menu };
};

const getLatestEntry = async (container: Container, menuId: string) => {
    const model = (await container.resolve(GetModelRepository).execute(NAVIGATION_MENU_MODEL_ID))
        .value!;
    const latest = (
        await container
            .resolve(GetLatestRevisionByEntryIdRepository)
            .execute<NavigationMenuValues>(model, { id: menuId })
    ).value!;
    return { model, latest };
};

const publishLatest = async (container: Container, menuId: string): Promise<void> => {
    const { model, latest } = await getLatestEntry(container, menuId);
    const { entry } = (
        await container
            .resolve(CreatePublishEntryDataFactory)
            .create<NavigationMenuValues>(model, latest)
    ).value!;
    const published = await container
        .resolve(PublishEntryRepository)
        .execute<NavigationMenuValues>(model, entry);
    expect(published.isOk()).toBe(true);
};

const writeSystemStamp = async (
    container: Container,
    menuId: string,
    systemStamp: string
): Promise<void> => {
    const { model, latest } = await getLatestEntry(container, menuId);
    const { entry } = (
        await container
            .resolve(UpdateEntryDataFactory)
            .create<NavigationMenuValues>(model, { values: { systemStamp } }, latest)
    ).value!;
    const updated = await container.resolve(UpdateEntryRepository).execute(model, entry);
    expect(updated.isOk()).toBe(true);
};

describe("UpdateMenuUseCase", () => {
    it("updates a draft in place with a fresh token", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        const tree = [groupNode("node-aaaaaa")];

        const result = await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, tree });

        expect(result.isOk()).toBe(true);
        const updated: NavigationMenu = result.value!.menu;
        expect(updated.id).toBe(menu.id);
        expect(updated.version).toBe(1);
        expect(updated.tree).toEqual(tree);
        expect(updated.savedOn).not.toBe(menu.savedOn);
        expect(updated.title).toBe("Main");
        expect(updated.systemStamp).toBeNull();
    });

    it("saves twice in a row with the token returned by the first save", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        const update = container.resolve(UpdateMenuUseCase);

        const first = await update.execute({ menuId: menu.menuId, token, title: "One" });
        expect(first.isOk()).toBe(true);
        expect(first.value!.token).toEqual(await tokenOf(container, menu.menuId));

        const second = await update.execute({
            menuId: menu.menuId,
            token: first.value!.token,
            title: "Two"
        });
        expect(second.isOk()).toBe(true);
        expect(second.value!.menu.title).toBe("Two");
        expect(second.value!.token).toEqual(await tokenOf(container, menu.menuId));
    });

    it("clears the menu settings for settings null and rejects an empty update", async () => {
        const { container, menu } = await setup();
        const update = container.resolve(UpdateMenuUseCase);
        const set = await update.execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId),
            settings: { a: 1 }
        });
        expect(set.value!.menu.settings).toEqual({ a: 1 });

        const cleared = await update.execute({
            menuId: menu.menuId,
            token: set.value!.token,
            settings: null
        });
        expect(cleared.isOk()).toBe(true);
        expect(cleared.value!.menu.settings).toEqual({});

        const empty = await update.execute({ menuId: menu.menuId, token: cleared.value!.token });
        expect(empty.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");
    });

    it("rejects the same token a second time as an editor change", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        const update = container.resolve(UpdateMenuUseCase);

        const first = await update.execute({ menuId: menu.menuId, token, title: "One" });
        expect(first.isOk()).toBe(true);

        const second = await update.execute({ menuId: menu.menuId, token, title: "Two" });
        expect(second.isFail()).toBe(true);
        expect(second.error!.code).toBe("NAVIGATION_MENU_STALE");
        expect((second.error as any).data.cause).toBe("editor");
    });

    it("rejects a save after another editor published", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        await publishLatest(container, menu.menuId);

        const result = await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, title: "Late" });
        expect(result.error!.code).toBe("NAVIGATION_MENU_STALE");
        expect((result.error as any).data.cause).toBe("editor");
    });

    it("rejects a save after sync wrote the menu", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        await writeSystemStamp(container, menu.menuId, "stamp-1");

        const result = await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, title: "Late" });
        expect(result.error!.code).toBe("NAVIGATION_MENU_STALE");
        expect((result.error as any).data.cause).toBe("sync");
    });

    it("keeps the systemStamp untouched when saving", async () => {
        const { container, menu } = await setup();
        await writeSystemStamp(container, menu.menuId, "stamp-1");
        const token = await tokenOf(container, menu.menuId);
        expect(token.systemStamp).toBe("stamp-1");

        const result = await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, title: "Edited" });
        expect(result.isOk()).toBe(true);
        expect(result.value!.menu.systemStamp).toBe("stamp-1");
    });

    it("carries the systemStamp into a revision created from a locked one", async () => {
        const { container, menu } = await setup();
        await writeSystemStamp(container, menu.menuId, "stamp-1");
        await publishLatest(container, menu.menuId);
        const token = await tokenOf(container, menu.menuId);

        const result = await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, title: "Second" });

        expect(result.isOk()).toBe(true);
        expect(result.value!.menu.version).toBe(2);
        expect(result.value!.menu.systemStamp).toBe("stamp-1");
        const { latest } = await getLatestEntry(container, menu.menuId);
        expect(latest.version).toBe(2);
        expect(latest.values.systemStamp).toBe("stamp-1");
        expect(result.value!.token.systemStamp).toBe("stamp-1");
    });

    it("creates a new draft revision from a published one", async () => {
        const { container, menu } = await setup();
        await publishLatest(container, menu.menuId);
        const token = await tokenOf(container, menu.menuId);
        const tree = [groupNode("node-aaaaaa")];

        const result = await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, tree });

        expect(result.isOk()).toBe(true);
        expect(result.value!.menu.version).toBe(2);
        expect(result.value!.menu.status).toBe("draft");
        expect(result.value!.menu.tree).toEqual(tree);

        const get = container.resolve(GetMenuUseCase);
        const published = (await get.execute({ menuId: menu.menuId, revision: "published" }))
            .value!;
        expect(published.menu.version).toBe(1);
        expect(published.menu.tree).toEqual([]);
        expect(published.publishedRevisionId).toBe(`${menu.menuId}#0001`);
    });

    it("rejects a stale tab on an old locked revision", async () => {
        const { container, menu } = await setup();
        await publishLatest(container, menu.menuId);
        const staleToken = await tokenOf(container, menu.menuId);
        const update = container.resolve(UpdateMenuUseCase);

        const fresh = await update.execute({
            menuId: menu.menuId,
            token: staleToken,
            title: "Other editor"
        });
        expect(fresh.isOk()).toBe(true);

        const result = await update.execute({
            menuId: menu.menuId,
            token: staleToken,
            title: "Stale tab"
        });
        expect(result.error!.code).toBe("NAVIGATION_MENU_STALE");
    });

    it("builds the token from the latest revision when an older one is requested", async () => {
        const { container, menu } = await setup();
        await publishLatest(container, menu.menuId);
        const token = await tokenOf(container, menu.menuId);
        await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, title: "Second" });

        const details = (
            await container
                .resolve(GetMenuUseCase)
                .execute({ menuId: menu.menuId, revision: `${menu.menuId}#0001` })
        ).value!;
        expect(details.menu.version).toBe(1);
        expect(details.token.latestRevisionId).toBe(`${menu.menuId}#0002`);
        expect(details.token.publishedRevisionId).toBe(`${menu.menuId}#0001`);
    });

    it("saves and reads back a node of an unregistered type unchanged", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        const ghost: NavigationMenuNode = {
            id: "ghost-aaaaaa",
            type: "ghost",
            title: "Ghost",
            data: { anything: [1, 2, { deep: true }] },
            overrides: { label: "Boo" },
            extensions: { colour: "white" },
            children: []
        } as NavigationMenuNode;

        const result = await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, tree: [ghost] });
        expect(result.isOk()).toBe(true);

        const read = (await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId }))
            .value!;
        expect(read.menu.tree).toEqual([ghost]);
    });

    it("fails with a validation error for an invalid tree", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);

        const result = await container.resolve(UpdateMenuUseCase).execute({
            menuId: menu.menuId,
            token,
            tree: [groupNode("node-aaaaaa"), groupNode("node-aaaaaa")]
        });
        expect(result.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");
    });

    it("reports maxDepth for a tree deeper than ten levels", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        let nested = groupNode("node-000011");
        for (let depth = 10; depth >= 1; depth--) {
            nested = groupNode(`node-0000${String(depth).padStart(2, "0")}`, [nested]);
        }

        const result = await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, tree: [nested] });
        expect(result.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");
        const issues = (result.error as any).data.issues as Array<{ code: string }>;
        expect(issues.map(issue => issue.code)).toContain("maxDepth");
    });

    it("rejects unknown keys and an invalid title", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        const update = container.resolve(UpdateMenuUseCase);

        const withLanguage = await update.execute({
            menuId: menu.menuId,
            token,
            language: "fr"
        } as any);
        expect(withLanguage.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");

        const withStamp = await update.execute({
            menuId: menu.menuId,
            token,
            systemStamp: "x"
        } as any);
        expect(withStamp.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");

        const blank = await update.execute({ menuId: menu.menuId, token, title: "   " });
        expect(blank.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");
    });

    it("stores the union of watch ids on the settings record when a tree is given", async () => {
        const { container, menu } = await setup(c => c.register(WatchedNodeType));
        const update = container.resolve(UpdateMenuUseCase);
        const watched = (id: string, ids: string[]): NavigationMenuNode => ({
            id,
            type: "watched",
            title: id,
            data: { ids },
            extensions: {},
            children: []
        });

        const first = await update.execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId),
            tree: [watched("node-aaaaaa", ["a", "b"]), watched("node-bbbbbb", ["b", "c"])]
        });
        expect(first.isOk()).toBe(true);

        const settings = container.resolve(MenuSettingsRecordRepository);
        expect((await settings.get(menu.menuId)).value!.editorWatchIds).toEqual(["a", "b", "c"]);

        const titleOnly = await update.execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId),
            title: "Renamed"
        });
        expect(titleOnly.isOk()).toBe(true);
        expect((await settings.get(menu.menuId)).value!.editorWatchIds).toEqual(["a", "b", "c"]);
    });

    it("fails without edit permission", async () => {
        const { menu, container } = await setup();
        const token = await tokenOf(container, menu.menuId);
        const { container: denied } = await useHandler({
            permissions: [{ name: "navigationMenus.menu", rwd: "r" }]
        }).handle();

        const result = await denied
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, title: "No" });
        expect(result.error!.code).toBe("NAVIGATION_MENU_NOT_AUTHORIZED");
    });
});
