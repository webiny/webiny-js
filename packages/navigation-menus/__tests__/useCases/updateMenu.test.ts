import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { Container } from "@webiny/di";
import { UpdateEntryRepository } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { UpdateEntryDataFactory } from "@webiny/api-headless-cms/exports/api/cms/entry.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestListNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { NoopTaskService } from "~/testing/index.js";
import { GroupRequestRepository } from "~/api/features/GroupRequests/abstractions.js";
import { CreateMenuCopyUseCase } from "~/api/features/CreateMenuCopy/abstractions.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { HookedMenuTreeValidator } from "~tests/helpers/validatorHook.js";
import { validatorHook } from "~tests/helpers/validatorHook.js";
import { getLatestEntry } from "~tests/helpers/menus.js";
import { groupNode } from "~tests/helpers/menus.js";
import { publishLatest } from "~tests/helpers/menus.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import { NavigationMenuAfterPublishEventHandler } from "~/api/features/PublishMenu/abstractions/index.js";
import { PublishMenuUseCase } from "~/api/features/PublishMenu/abstractions/index.js";
import { NavigationMenuAfterUpdateEventHandler } from "~/api/features/UpdateMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import type { UpdateMenuInput } from "~/api/features/UpdateMenu/abstractions/index.js";
import { WriteMenuBySystemUseCase } from "~/api/features/WriteMenuBySystem/abstractions.js";
import type { NavigationMenuValidationError } from "~/api/domain/errors.js";

const setup = async (register?: (container: Container) => void) => {
    const { container } = await useHandler({ register }).handle();
    const menu = (
        await container.resolve(CreateMenuUseCase).execute({ title: "Main", slug: "main" })
    ).value!.menu;
    return { container, menu };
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

        const emptied = await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token: result.value!.token, tree: [] });
        expect(emptied.isOk()).toBe(true);
        const readBack = await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId });
        expect(readBack.value!.menu.tree).toEqual([]);
    });

    it("refuses a save when a sync wrote the menu after the token check", async () => {
        const { container, menu } = await setup(c => c.registerDecorator(HookedMenuTreeValidator));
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
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, tree: [groupNode("node-aaaaaa")] });

        expect(result.error).toMatchObject({
            code: "NavigationMenus/Menu/Stale",
            data: { cause: "sync" }
        });
        const stored = await other.container
            .resolve(GetMenuUseCase)
            .execute({ menuId: menu.menuId });
        expect(stored.value!.menu.tree.map(node => node.id)).toEqual(["node-synced"]);
    });

    it("events carry the tree", async () => {
        const updates: NavigationMenuAfterUpdateEventHandler.Event["payload"][] = [];
        const publishes: NavigationMenuAfterPublishEventHandler.Event["payload"][] = [];

        class AfterUpdate implements NavigationMenuAfterUpdateEventHandler.Interface {
            async handle(event: NavigationMenuAfterUpdateEventHandler.Event) {
                updates.push(event.payload);
            }
        }
        class AfterPublish implements NavigationMenuAfterPublishEventHandler.Interface {
            async handle(event: NavigationMenuAfterPublishEventHandler.Event) {
                publishes.push(event.payload);
            }
        }
        const { container, menu } = await setup(c => {
            const afterUpdate = NavigationMenuAfterUpdateEventHandler.createImplementation({
                implementation: AfterUpdate,
                dependencies: []
            });
            const afterPublish = NavigationMenuAfterPublishEventHandler.createImplementation({
                implementation: AfterPublish,
                dependencies: []
            });
            c.register(afterUpdate);
            c.register(afterPublish);
        });
        const update = container.resolve(UpdateMenuUseCase);
        const firstTree = [groupNode("node-aaaaaa", [groupNode("node-bbbbbb")])];
        const secondTree = [groupNode("node-cccccc", [groupNode("node-dddddd")])];

        const first = await update.execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId),
            tree: firstTree
        });
        const second = await update.execute({
            menuId: menu.menuId,
            token: first.value!.token,
            tree: secondTree
        });
        const published = await container
            .resolve(PublishMenuUseCase)
            .execute({ revisionId: menu.id, token: second.value!.token });
        expect(published.isOk()).toBe(true);

        expect(updates).toHaveLength(2);
        expect(updates[1].original.tree).toEqual(firstTree);
        expect(updates[1].original).not.toHaveProperty("nodes");
        expect(updates[1].menu.tree).toEqual(secondTree);
        expect(updates[1].menu).not.toHaveProperty("nodes");
        expect(publishes).toHaveLength(1);
        expect(publishes[0].menu.tree).toEqual(secondTree);
        expect(publishes[0].menu).not.toHaveProperty("nodes");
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
            settings: { trailingSlash: "add" }
        });
        expect(set.value!.menu.settings).toEqual({ trailingSlash: "add" });

        const cleared = await update.execute({
            menuId: menu.menuId,
            token: set.value!.token,
            settings: null
        });
        expect(cleared.isOk()).toBe(true);
        expect(cleared.value!.menu.settings).toEqual({});

        const empty = await update.execute({ menuId: menu.menuId, token: cleared.value!.token });
        expect(empty.error!.code).toBe("NavigationMenus/Menu/ValidationError");
    });

    it("rejects the same token a second time as an editor change", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        const update = container.resolve(UpdateMenuUseCase);

        const first = await update.execute({ menuId: menu.menuId, token, title: "One" });
        expect(first.isOk()).toBe(true);

        const second = await update.execute({ menuId: menu.menuId, token, title: "Two" });
        expect(second.isFail()).toBe(true);
        expect(second.error!.code).toBe("NavigationMenus/Menu/Stale");
        const latest = (await container.resolve(GetMenuUseCase).execute({ menuId: menu.menuId }))
            .value!;
        expect(second.error!.data).toEqual({
            cause: "editor",
            savedBy: latest.menu.savedBy.displayName,
            savedOn: latest.menu.savedOn
        });
    });

    it("rejects a save after another editor published", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        await publishLatest(container, menu.menuId);

        const result = await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, title: "Late" });
        expect(result.error!.code).toBe("NavigationMenus/Menu/Stale");
        expect(result.error!.data).toEqual({ cause: "publish" });
    });

    it("rejects a save after sync wrote the menu", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        await writeSystemStamp(container, menu.menuId, "stamp-1");

        const result = await container
            .resolve(UpdateMenuUseCase)
            .execute({ menuId: menu.menuId, token, title: "Late" });
        expect(result.error!.code).toBe("NavigationMenus/Menu/Stale");
        expect(result.error!.data).toEqual({ cause: "sync" });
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
        expect(result.error!.code).toBe("NavigationMenus/Menu/Stale");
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
            targetTitle: "About us",
            data: { anything: [1, 2, { deep: true }] },
            overrides: { label: "Boo" },
            extensions: { colour: "white" },
            children: []
        };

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
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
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
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const error = result.error as NavigationMenuValidationError;
        const issues = error.data.issues;
        expect(issues.map(issue => issue.code)).toContain("maxDepth");
    });

    it("rejects unknown keys and an invalid title", async () => {
        const { container, menu } = await setup();
        const token = await tokenOf(container, menu.menuId);
        const update = container.resolve(UpdateMenuUseCase);

        const languageInput = {
            menuId: menu.menuId,
            token,
            language: "fr"
        } as unknown as UpdateMenuInput;
        const withLanguage = await update.execute(languageInput);
        expect(withLanguage.error!.code).toBe("NavigationMenus/Menu/ValidationError");

        const stampInput = {
            menuId: menu.menuId,
            token,
            systemStamp: "x"
        } as unknown as UpdateMenuInput;
        const withStamp = await update.execute(stampInput);
        expect(withStamp.error!.code).toBe("NavigationMenus/Menu/ValidationError");

        const blank = await update.execute({ menuId: menu.menuId, token, title: "   " });
        expect(blank.error!.code).toBe("NavigationMenus/Menu/ValidationError");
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
        expect(result.error!.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });
});

const copySourceTree: NavigationMenuNode[] = [
    {
        id: "node-aaaaaa",
        type: "group",
        title: "Products",
        data: {},
        extensions: {},
        children: [
            {
                id: "node-bbbbbb",
                type: "testPage",
                title: "About",
                data: { pageId: "page-1" },
                extensions: {},
                children: []
            }
        ]
    }
];

const setupCopy = async (syncMode: "publishWhenTranslated" | "draft") => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestLinkNodeType);
            c.register(TestListNodeType);
            c.register(TestPageNodeType);
        }
    }).handle();
    const root = (
        await container.resolve(CreateMenuUseCase).execute({
            title: "Main",
            slug: "main",
            language: "en",
            tree: copySourceTree
        })
    ).value!.menu;
    const copy = (
        await container
            .resolve(CreateMenuCopyUseCase)
            .execute({ menuId: root.menuId, language: "de", syncMode })
    ).value!.menu;
    const tasks = container.resolve(TaskService) as unknown as NoopTaskService;
    return { container, root, copy, tasks };
};

/** When the group request last recorded the menu as touched. */
const touchedAt = async (container: Container, groupId: string, menuId: string) => {
    const request = (await container.resolve(GroupRequestRepository).get(groupId)).value!;
    return request.touchedMenuIds[menuId];
};

describe("UpdateMenuUseCase on language copies", () => {
    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
    });

    it("triggers the group when a publishWhenTranslated copy clears its last flag", async () => {
        const { container, root, copy } = await setupCopy("publishWhenTranslated");
        expect(copy.tree[0].needsTranslation).toBe(true);
        expect(copy.tree[0].children[0].needsTranslation).toBe(true);
        const before = await touchedAt(container, root.menuId, copy.menuId);
        await new Promise(resolve => setTimeout(resolve, 5));

        const cleared = structuredClone(copy.tree);
        cleared[0].needsTranslation = false;
        cleared[0].children[0].needsTranslation = false;
        const result = await container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(container, copy.menuId),
            tree: cleared
        });

        expect(result.isOk()).toBe(true);
        expect(result.value!.menu.tree[0].children[0].needsTranslation).toBeUndefined();
        const after = await touchedAt(container, root.menuId, copy.menuId);
        expect(after > before).toBe(true);
    });

    it("does not trigger while a flag remains", async () => {
        const { container, root, copy } = await setupCopy("publishWhenTranslated");
        const before = await touchedAt(container, root.menuId, copy.menuId);
        await new Promise(resolve => setTimeout(resolve, 5));
        const partlyCleared = structuredClone(copy.tree);
        partlyCleared[0].children[0].needsTranslation = false;
        const result = await container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(container, copy.menuId),
            tree: partlyCleared
        });
        expect(result.isOk()).toBe(true);
        expect(await touchedAt(container, root.menuId, copy.menuId)).toBe(before);
    });

    it("does not trigger for a copy of another sync mode", async () => {
        const { container, root, copy } = await setupCopy("draft");
        const before = await touchedAt(container, root.menuId, copy.menuId);
        await new Promise(resolve => setTimeout(resolve, 5));
        const cleared = structuredClone(copy.tree);
        cleared[0].needsTranslation = false;
        cleared[0].children[0].needsTranslation = false;
        const result = await container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(container, copy.menuId),
            tree: cleared
        });
        expect(result.isOk()).toBe(true);
        expect(await touchedAt(container, root.menuId, copy.menuId)).toBe(before);
    });

    it("saves a node turned into a list after its source-linked child was deleted", async () => {
        const { container, copy } = await setupCopy("draft");
        const edited = structuredClone(copy.tree);
        edited[0].type = "testList";
        edited[0].children = [];

        const result = await container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(container, copy.menuId),
            tree: edited
        });

        expect(result.isOk()).toBe(true);
        const saved = result.value!.menu.tree;
        expect(saved.map(node => node.id)).toEqual(["node-aaaaaa", "node-bbbbbb"]);
        expect(saved[0].type).toBe("testList");
        expect(saved[1].excludedFromSync).toBe(true);
    });

    it("resets a forged excludedFromSync on a live node and still validates it", async () => {
        const { container, copy } = await setupCopy("draft");
        const forged = structuredClone(copy.tree);
        forged[0].children[0].excludedFromSync = true;
        forged[0].children[0].title = "x".repeat(201);

        const result = await container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(container, copy.menuId),
            tree: forged
        });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");

        const valid = structuredClone(copy.tree);
        valid[0].children[0].excludedFromSync = true;
        const saved = await container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(container, copy.menuId),
            tree: valid
        });
        expect(saved.isOk()).toBe(true);
        expect(saved.value!.menu.tree[0].children[0].excludedFromSync).toBeUndefined();
    });

    it("keeps a tombstone when the client sends excludedFromSync false", async () => {
        const { container, copy } = await setupCopy("draft");
        const removed = structuredClone(copy.tree);
        removed[0].children = [];
        const first = await container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(container, copy.menuId),
            tree: removed
        });
        const tree = structuredClone(first.value!.menu.tree);
        tree[1].excludedFromSync = false;

        const second = await container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(container, copy.menuId),
            tree
        });
        expect(second.isOk()).toBe(true);
        expect(second.value!.menu.tree[1].id).toBe("node-bbbbbb");
        expect(second.value!.menu.tree[1].excludedFromSync).toBe(true);
    });

    it("rejects duplicate ids and over-deep trees of a copy save before the merge", async () => {
        const { container, copy } = await setupCopy("draft");
        const duplicated = structuredClone(copy.tree);
        duplicated.push(structuredClone(duplicated[0]));
        const duplicate = await container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(container, copy.menuId),
            tree: duplicated
        });
        expect(duplicate.isFail()).toBe(true);
        expect(duplicate.error!.code).toBe("NavigationMenus/Menu/ValidationError");

        let deep = groupNode("node-d00000");
        for (let i = 1; i < 120; i++) {
            deep = groupNode(`node-d${String(i).padStart(5, "0")}`, [deep]);
        }
        const tooDeep = await container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(container, copy.menuId),
            tree: [deep]
        });
        expect(tooDeep.isFail()).toBe(true);
        expect(tooDeep.error!.code).toBe("NavigationMenus/Menu/ValidationError");
    });

    it("rejects a 2001-node copy save before the merge", async () => {
        const { container, copy } = await setupCopy("draft");
        const tree = Array.from({ length: 2001 }, (_, i) =>
            groupNode(`node-n${String(i).padStart(5, "0")}`)
        );
        const result = await container.resolve(UpdateMenuUseCase).execute({
            menuId: copy.menuId,
            token: await tokenOf(container, copy.menuId),
            tree
        });
        expect(result.isFail()).toBe(true);
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const error = result.error as NavigationMenuValidationError;
        expect(JSON.stringify(error.data)).toContain("maxTotalNodes");
    });

    it("strips client-sent sync fields from a root save and from a new menu", async () => {
        const { container, menu } = await setup();
        const sent: NavigationMenuNode[] = [
            { ...groupNode("node-aaaaaa"), sourceNodeId: "node-zzzzzz", needsTranslation: true }
        ];
        const result = await container.resolve(UpdateMenuUseCase).execute({
            menuId: menu.menuId,
            token: await tokenOf(container, menu.menuId),
            tree: sent
        });
        expect(result.isOk()).toBe(true);
        expect(result.value!.menu.tree[0].sourceNodeId).toBeUndefined();
        expect(result.value!.menu.tree[0].needsTranslation).toBeUndefined();

        const created = await container.resolve(CreateMenuUseCase).execute({
            title: "Other",
            slug: "other",
            tree: sent
        });
        expect(created.isOk()).toBe(true);
        expect(created.value!.menu.tree[0].sourceNodeId).toBeUndefined();
        expect(created.value!.menu.tree[0].needsTranslation).toBeUndefined();
    });
});
