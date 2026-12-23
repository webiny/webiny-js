import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import { TaskService } from "@webiny/api-core/exports/api/tasks.js";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { runBuildTask } from "~/testing/index.js";
import { NoopTaskService } from "~/testing/index.js";
import type { BuildGroupTaskInput } from "~/api/features/BuildGroupTask/types.js";
import { TriggerGroupBuild } from "~/api/features/TriggerGroupBuild/abstractions.js";
import { TestLinkNodeType } from "~tests/helpers/buildNodeTypes.js";
import { TestPageNodeType } from "~tests/helpers/buildNodeTypes.js";
import { resetBuildNodeTypeCalls } from "~tests/helpers/buildNodeTypes.js";
import { testPageTranslations } from "~tests/helpers/buildNodeTypes.js";
import { CHANGE_MENU_SLUG } from "./menuQueries.js";
import { CHANGE_MENU_SYNC_MODE } from "./menuQueries.js";
import { CHECK_MENU_SLUG } from "./menuQueries.js";
import { DETACH_MENU_COPY } from "./menuQueries.js";
import { DUPLICATE_MENU_GROUP } from "./menuQueries.js";
import { GET_MENU_GROUP_DUPLICATE_STATUS } from "./menuQueries.js";
import { RETRY_MENU_GROUP_DUPLICATE } from "./menuQueries.js";
import { CREATE_MENU } from "./menuQueries.js";
import { CREATE_MENU_COPY } from "./menuQueries.js";
import { GET_MENU } from "./menuQueries.js";
import { GET_MENU_COPIES } from "./menuQueries.js";
import { GET_MENU_SOURCE_CHANGES } from "./menuQueries.js";
import { PREVIEW_MENU_COPY } from "./menuQueries.js";
import { RESTORE_MENU_NODES } from "./menuQueries.js";
import { SYNC_MENU_COPY } from "./menuQueries.js";
import { UPDATE_MENU } from "./menuQueries.js";
import { PUBLISH_MENU } from "./menuQueries.js";
import { UNPUBLISH_MENU } from "./menuQueries.js";

const tree = [
    {
        id: "node-aaaaaa",
        type: "testPage",
        title: "About",
        data: { pageId: "page-1" },
        extensions: {},
        children: []
    }
];

describe("Navigation menu copies GraphQL", () => {
    const handler = useGraphQLHandler({
        register: container => {
            container.register(TestLinkNodeType);
            container.register(TestPageNodeType);
        }
    });

    const run = async (query: string, variables?: Record<string, unknown>) => {
        const [response] = await handler.invoke({ body: { query, variables } });
        return response;
    };

    beforeEach(() => {
        resetBuildNodeTypeCalls();
        testPageTranslations["page-1"] = { de: "page-1-de" };
    });

    it("createMenuCopy clones a menu into a language and refuses a taken one", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;

        const copied = await run(CREATE_MENU_COPY, {
            input: { menuId: root.menuId, language: "de", syncMode: "manual" }
        });
        const result = copied.data.navigationMenus.createMenuCopy;
        expect(result.error).toBeNull();
        expect(result.data.menu.language).toBe("de");
        expect(result.data.menu.tree[0].data).toEqual({ pageId: "page-1-de" });
        expect(result.data.menu.tree[0].sourceNodeId).toBe("node-aaaaaa");

        const taken = await run(CREATE_MENU_COPY, {
            input: { menuId: root.menuId, language: "de" }
        });
        const error = taken.data.navigationMenus.createMenuCopy.error;
        expect(error.code).toBe("NavigationMenus/Menu/LanguageTaken");
        expect(error.data).toEqual({ language: "de", menuId: result.data.menu.menuId });
    });

    it("previewMenuCopy counts the clone and reports an unknown menu", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;

        const preview = await run(PREVIEW_MENU_COPY, { menuId: root.menuId, language: "de" });
        const result = preview.data.navigationMenus.previewMenuCopy;
        expect(result.error).toBeNull();
        expect(result.data).toEqual({
            nodes: 1,
            mapped: 1,
            missingTranslation: 0,
            needsTranslation: 1,
            languageTaken: false
        });

        const missing = await run(PREVIEW_MENU_COPY, { menuId: "nope", language: "de" });
        expect(missing.data.navigationMenus.previewMenuCopy.error.code).toBe(
            "NavigationMenus/Menu/NotFound"
        );
    });

    it("changeMenuSyncMode switches a copy and refuses a root", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;
        const copied = await run(CREATE_MENU_COPY, {
            input: { menuId: root.menuId, language: "de", syncMode: "draft" }
        });
        const copy = copied.data.navigationMenus.createMenuCopy.data.menu;

        const changed = await run(CHANGE_MENU_SYNC_MODE, {
            menuId: copy.menuId,
            syncMode: "manual"
        });
        const result = changed.data.navigationMenus.changeMenuSyncMode;
        expect(result.error).toBeNull();
        expect(result.data).toEqual({
            menuId: copy.menuId,
            groupId: root.menuId,
            source: root.menuId,
            syncMode: "manual"
        });

        const refused = await run(CHANGE_MENU_SYNC_MODE, {
            menuId: root.menuId,
            syncMode: "draft"
        });
        expect(refused.data.navigationMenus.changeMenuSyncMode.error.code).toBe(
            "NavigationMenus/Menu/NotACopy"
        );
    });

    it("unpublishMenu returns `syncModeChanged` for a copy in a publishing mode", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;
        const copied = await run(CREATE_MENU_COPY, {
            input: { menuId: root.menuId, language: "de", syncMode: "publish" }
        });
        const copyResult = copied.data.navigationMenus.createMenuCopy.data;
        const published = await run(PUBLISH_MENU, {
            revisionId: copyResult.menu.id,
            token: copyResult.token
        });
        const publishedResult = published.data.navigationMenus.publishMenu;
        expect(publishedResult.error).toBeNull();

        const unpublished = await run(UNPUBLISH_MENU, {
            menuId: copyResult.menu.menuId,
            token: publishedResult.data.token
        });
        const result = unpublished.data.navigationMenus.unpublishMenu;
        expect(result.error).toBeNull();
        expect(result.data.syncModeChanged).toBe("draft");
    });

    it("syncMenuCopy requests a sync of a copy and refuses a root", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;
        const copied = await run(CREATE_MENU_COPY, {
            input: { menuId: root.menuId, language: "de", syncMode: "manual" }
        });
        const copy = copied.data.navigationMenus.createMenuCopy.data.menu;

        const synced = await run(SYNC_MENU_COPY, { menuId: copy.menuId });
        expect(synced.data.navigationMenus.syncMenuCopy).toEqual({ data: true, error: null });

        const refused = await run(SYNC_MENU_COPY, { menuId: root.menuId });
        expect(refused.data.navigationMenus.syncMenuCopy.error.code).toBe(
            "NavigationMenus/Menu/NotACopy"
        );
    });

    it("restoreMenuNodes flags a tombstone restore pending and refuses a stale token", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;
        const copied = await run(CREATE_MENU_COPY, {
            input: { menuId: root.menuId, language: "de", syncMode: "manual" }
        });
        const copyResult = copied.data.navigationMenus.createMenuCopy.data;
        const removed = await run(UPDATE_MENU, {
            input: { menuId: copyResult.menu.menuId, token: copyResult.token, tree: [] }
        });
        const removedResult = removed.data.navigationMenus.updateMenu;
        expect(removedResult.error).toBeNull();
        expect(removedResult.data.menu.tree[0].excludedFromSync).toBe(true);

        const restored = await run(RESTORE_MENU_NODES, {
            menuId: copyResult.menu.menuId,
            nodeIds: ["node-aaaaaa"],
            token: removedResult.data.token
        });
        const result = restored.data.navigationMenus.restoreMenuNodes;
        expect(result.error).toBeNull();
        expect(result.data.menu.tree).toMatchObject([
            { id: "node-aaaaaa", excludedFromSync: true, restorePending: true }
        ]);

        const reloaded = await run(GET_MENU, { menuId: copyResult.menu.menuId });
        expect(reloaded.data.navigationMenus.getMenu.data.menu.tree).toMatchObject([
            { id: "node-aaaaaa", excludedFromSync: true, restorePending: true }
        ]);

        const stale = await run(RESTORE_MENU_NODES, {
            menuId: copyResult.menu.menuId,
            nodeIds: ["node-aaaaaa"],
            token: removedResult.data.token
        });
        expect(stale.data.navigationMenus.restoreMenuNodes.error.code).toBe(
            "NavigationMenus/Menu/Stale"
        );
    });

    it("getMenuCopies lists the copies of a group and reports an unknown menu", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;
        const copied = await run(CREATE_MENU_COPY, {
            input: { menuId: root.menuId, language: "de", syncMode: "manual" }
        });
        const copy = copied.data.navigationMenus.createMenuCopy.data.menu;

        const listed = await run(GET_MENU_COPIES, { menuId: copy.menuId });
        const result = listed.data.navigationMenus.getMenuCopies;
        expect(result.error).toBeNull();
        expect(result.data.rootMenuId).toBe(root.menuId);
        expect(result.data.root).toEqual({
            menuId: root.menuId,
            title: "Main",
            language: "en",
            status: "draft"
        });
        expect(result.data.copies).toEqual([
            {
                menuId: copy.menuId,
                title: "Main",
                language: "de",
                status: "draft",
                syncMode: "manual",
                sourceHasChanges: false,
                syncPending: false,
                syncRecommended: false,
                publishPending: false,
                flags: { nodes: 1, translated: 0, needsTranslation: 1, missingTranslation: 0 },
                syncError: null
            }
        ]);

        const missing = await run(GET_MENU_COPIES, { menuId: "nope" });
        expect(missing.data.navigationMenus.getMenuCopies.error.code).toBe(
            "NavigationMenus/Menu/NotFound"
        );
    });

    it("getMenuSourceChanges lists what changed in the source and refuses a root", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const rootResult = created.data.navigationMenus.createMenu.data;
        const root = rootResult.menu;
        const copied = await run(CREATE_MENU_COPY, {
            input: { menuId: root.menuId, language: "de", syncMode: "manual" }
        });
        const copy = copied.data.navigationMenus.createMenuCopy.data.menu;

        const updated = await run(UPDATE_MENU, {
            input: {
                menuId: root.menuId,
                token: rootResult.token,
                tree: [{ ...tree[0], title: "About us" }]
            }
        });
        const updatedResult = updated.data.navigationMenus.updateMenu;
        expect(updatedResult.error).toBeNull();
        const published = await run(PUBLISH_MENU, {
            revisionId: updatedResult.data.menu.id,
            token: updatedResult.data.token
        });
        expect(published.data.navigationMenus.publishMenu.error).toBeNull();

        const changes = await run(GET_MENU_SOURCE_CHANGES, { menuId: copy.menuId });
        expect(changes.data.navigationMenus.getMenuSourceChanges).toEqual({
            data: [
                {
                    kind: "renamed",
                    sourceNodeId: "node-aaaaaa",
                    nodeId: "node-aaaaaa",
                    title: "About us",
                    settings: null,
                    fieldLabels: null
                }
            ],
            error: null
        });

        const refused = await run(GET_MENU_SOURCE_CHANGES, { menuId: root.menuId });
        expect(refused.data.navigationMenus.getMenuSourceChanges.error.code).toBe(
            "NavigationMenus/Menu/NotACopy"
        );
    });

    it("detachMenuCopy moves a copy into its own group and refuses a taken slug and a root", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;
        const copied = await run(CREATE_MENU_COPY, {
            input: { menuId: root.menuId, language: "de", syncMode: "manual" }
        });
        const copy = copied.data.navigationMenus.createMenuCopy.data.menu;

        const taken = await run(DETACH_MENU_COPY, { menuId: copy.menuId, slug: "main" });
        expect(taken.data.navigationMenus.detachMenuCopy.error.code).toBe(
            "NavigationMenus/MenuGroup/SlugTaken"
        );

        const detached = await run(DETACH_MENU_COPY, { menuId: copy.menuId, slug: "haupt" });
        expect(detached.data.navigationMenus.detachMenuCopy).toEqual({
            data: {
                groupId: copy.menuId,
                rootMenuId: copy.menuId,
                slug: "haupt",
                slugLocked: false
            },
            error: null
        });

        const refused = await run(DETACH_MENU_COPY, { menuId: root.menuId, slug: "other" });
        expect(refused.data.navigationMenus.detachMenuCopy.error.code).toBe(
            "NavigationMenus/Menu/NotACopy"
        );
    });

    it("getMenu shows the group slug unlocked until the first build and locked after an unpublish", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const createdResult = created.data.navigationMenus.createMenu.data;
        const menuId = createdResult.menu.menuId;
        const slugLockedOf = async () => {
            const response = await run(GET_MENU, { menuId });
            const result = response.data.navigationMenus.getMenu;
            expect(result.error).toBeNull();
            return result.data.group.slugLocked;
        };
        const { container } = await useHandler({
            register: c => {
                c.register(TestLinkNodeType);
                c.register(TestPageNodeType);
            }
        }).handle();
        const tasks = container.resolve(TaskService) as unknown as NoopTaskService;
        const build = async () => {
            const triggered = await container
                .resolve(TriggerGroupBuild)
                .execute({ groupKeys: [menuId] });
            expect(triggered.isOk()).toBe(true);
            const input = tasks.triggered[tasks.triggered.length - 1].input as BuildGroupTaskInput;
            await runBuildTask(container, { input });
        };

        expect(await slugLockedOf()).toBe(false);

        const published = await run(PUBLISH_MENU, {
            revisionId: createdResult.menu.id,
            token: createdResult.token
        });
        const publishedResult = published.data.navigationMenus.publishMenu;
        expect(publishedResult.error).toBeNull();
        await build();

        expect(await slugLockedOf()).toBe(true);

        const unpublished = await run(UNPUBLISH_MENU, {
            menuId,
            token: publishedResult.data.token
        });
        expect(unpublished.data.navigationMenus.unpublishMenu.error).toBeNull();
        await build();

        expect(await slugLockedOf()).toBe(true);
    });

    it("changeMenuSlug returns the group with its slug unlocked", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;

        const changed = await run(CHANGE_MENU_SLUG, { groupId: root.menuId, slug: "primary" });

        expect(changed.data.navigationMenus.changeMenuSlug).toEqual({
            data: {
                groupId: root.menuId,
                rootMenuId: root.menuId,
                slug: "primary",
                slugLocked: false
            },
            error: null
        });
    });

    it("checkMenuSlug reports a free slug, a taken one with its owner, and an invalid one", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;

        const free = await run(CHECK_MENU_SLUG, { slug: "free-slug" });
        expect(free.data.navigationMenus.checkMenuSlug).toEqual({
            data: { available: true, takenBy: null },
            error: null
        });

        const taken = await run(CHECK_MENU_SLUG, { slug: "main" });
        expect(taken.data.navigationMenus.checkMenuSlug.data).toEqual({
            available: false,
            takenBy: { groupId: root.menuId, rootMenuId: root.menuId, title: "Main" }
        });

        const own = await run(CHECK_MENU_SLUG, { slug: "main", groupId: root.menuId });
        expect(own.data.navigationMenus.checkMenuSlug.data.available).toBe(true);

        const invalid = await run(CHECK_MENU_SLUG, { slug: "Not Valid!" });
        expect(invalid.data.navigationMenus.checkMenuSlug.error.code).toBe(
            "NavigationMenus/Menu/ValidationError"
        );
    });

    it("duplicateMenuGroup, getMenuGroupDuplicateStatus and retryMenuGroupDuplicate", async () => {
        const created = await run(CREATE_MENU, {
            input: { title: "Main", slug: "main", language: "en", tree }
        });
        const root = created.data.navigationMenus.createMenu.data.menu;

        const taken = await run(DUPLICATE_MENU_GROUP, {
            menuId: root.menuId,
            slug: "main",
            title: "Main two"
        });
        expect(taken.data.navigationMenus.duplicateMenuGroup.error.code).toBe(
            "NavigationMenus/MenuGroup/SlugTaken"
        );

        const duplicated = await run(DUPLICATE_MENU_GROUP, {
            menuId: root.menuId,
            slug: "main-two",
            title: "Main two"
        });
        const group = duplicated.data.navigationMenus.duplicateMenuGroup.data;
        expect(group).toEqual({
            groupId: group.groupId,
            rootMenuId: group.groupId,
            slug: "main-two",
            duplicating: true
        });

        const status = await run(GET_MENU_GROUP_DUPLICATE_STATUS, { groupId: group.groupId });
        expect(status.data.navigationMenus.getMenuGroupDuplicateStatus).toEqual({
            data: { duplicating: true, running: false, created: 1, total: 1 },
            error: null
        });

        const retried = await run(RETRY_MENU_GROUP_DUPLICATE, { groupId: group.groupId });
        expect(retried.data.navigationMenus.retryMenuGroupDuplicate).toEqual({
            data: true,
            error: null
        });

        const refused = await run(RETRY_MENU_GROUP_DUPLICATE, { groupId: root.menuId });
        expect(refused.data.navigationMenus.retryMenuGroupDuplicate.error.code).toBe(
            "NavigationMenus/Menu/ValidationError"
        );
    });
});
