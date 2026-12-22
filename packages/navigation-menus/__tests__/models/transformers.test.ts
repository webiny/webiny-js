import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { isPublishingEnabled } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NavigationMenuTransformersFeature } from "~/api/features/Transformers/feature.js";
import { NavigationMenuTransformer } from "~/api/features/Transformers/NavigationMenuTransformer/abstractions.js";
import { NavigationMenuGroupTransformer } from "~/api/features/Transformers/NavigationMenuGroupTransformer/abstractions.js";
import { NavigationMenuSettingsTransformer } from "~/api/features/Transformers/NavigationMenuSettingsTransformer/abstractions.js";
import { NavigationMenuGroupRequestTransformer } from "~/api/features/Transformers/NavigationMenuGroupRequestTransformer/abstractions.js";
import { NavigationMenuGroupOwnerTransformer } from "~/api/features/Transformers/NavigationMenuGroupOwnerTransformer/abstractions.js";
import { NavigationMenuSyncStateTransformer } from "~/api/features/Transformers/NavigationMenuSyncStateTransformer/abstractions.js";
import { NavigationMenuBuildTransformer } from "~/api/features/Transformers/NavigationMenuBuildTransformer/abstractions.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import { GroupRecordId } from "~/api/domain/GroupRecordId.js";
import { SettingsRecordId } from "~/api/domain/SettingsRecordId.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";
import { NAVIGATION_MENU_GROUP_MODEL_ID } from "~/api/domain/constants.js";
import { NAVIGATION_MENU_SETTINGS_MODEL_ID } from "~/api/domain/constants.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import type { StoredNavigationMenuNode } from "~/api/domain/StoredNavigationMenu.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationMenuGroupValues } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuGroupRequestValues } from "~/api/domain/NavigationMenuGroupRequest.js";
import type { NavigationMenuGroupOwnerValues } from "~/api/domain/NavigationMenuGroupOwner.js";
import type { NavigationMenuSyncStateValues } from "~/api/domain/NavigationMenuSyncState.js";
import type { NavigationMenuSettingsValues } from "~/api/domain/NavigationMenuSettingsRecord.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { NavigationMenuBuildValues } from "~/api/domain/NavigationMenuBuild.js";
import { Container } from "@webiny/di";

const identity = { id: "id-1", displayName: "John", type: "admin" };

const createEntry = <T extends CmsEntryValues>(
    values: T,
    overrides: Partial<CmsEntry<T>> = {}
): CmsEntry<T> => {
    const entry = {
        id: "abc123#0002",
        entryId: "abc123",
        version: 2,
        status: "draft",
        locked: false,
        values,
        savedOn: "2026-01-02T00:00:00.000Z",
        createdOn: "2026-01-01T00:00:00.000Z",
        savedBy: identity,
        createdBy: identity,
        ...overrides
    };
    return entry as CmsEntry<T>;
};

const container = new Container();
NavigationMenuTransformersFeature.register(container);
const menus = container.resolve(NavigationMenuTransformer);
const groups = container.resolve(NavigationMenuGroupTransformer);
const settings = container.resolve(NavigationMenuSettingsTransformer);
const syncStates = container.resolve(NavigationMenuSyncStateTransformer);
const requests = container.resolve(NavigationMenuGroupRequestTransformer);
const owners = container.resolve(NavigationMenuGroupOwnerTransformer);
const builds = container.resolve(NavigationMenuBuildTransformer);

describe("record ids", () => {
    it("derives group and settings record ids", () => {
        expect(GroupRecordId.from("abc123").toString()).toBe("g-abc123");
        expect(SettingsRecordId.from("abc123").toString()).toBe("s-abc123");
    });
});

describe("NavigationMenuTransformer", () => {
    const tree: NavigationMenuNode[] = [
        {
            id: "node-aaa1",
            type: "group",
            title: "Parent",
            data: {},
            extensions: {},
            children: [
                {
                    id: "node-bbb2",
                    type: "external",
                    title: "Child",
                    targetTitle: "Target",
                    hidden: true,
                    openIn: "blank",
                    data: { url: "/child" },
                    overrides: { template: "/x" },
                    extensions: { icon: "star" },
                    expandPlacement: "inline",
                    sourceNodeId: "node-src2",
                    movedBySync: true,
                    needsTranslation: true,
                    missingTranslation: true,
                    changedBySync: true,
                    sourceTitleBefore: "Before",
                    sourceTextHash: "hash",
                    children: []
                },
                {
                    id: "node-ccc3",
                    type: "external",
                    data: {},
                    extensions: {},
                    sourceNodeId: "node-src3",
                    excludedFromSync: true,
                    restorePending: true,
                    children: []
                }
            ]
        },
        { id: "node-ddd4", type: "group", title: "Last", data: {}, extensions: {}, children: [] }
    ];

    it("round trips a menu with a 2-level tree", () => {
        const values = menus.toCreateValues({
            title: "Main",
            nodes: FlatNodes.flatten(tree),
            settings: { a: 1 }
        });
        expect(typeof values.nodes).toBe("string");
        expect(values).not.toHaveProperty("tree");
        const nodes: StoredNavigationMenuNode[] = JSON.parse(values.nodes!);
        expect(nodes.map(node => [node.id, node.parentId])).toEqual([
            ["node-aaa1", null],
            ["node-bbb2", "node-aaa1"],
            ["node-ccc3", "node-aaa1"],
            ["node-ddd4", null]
        ]);
        expect(nodes.some(node => "children" in node)).toBe(false);
        expect(values).not.toHaveProperty("systemStamp");

        const stored = menus.toStoredMenu(createEntry(values));
        const menu = StoredMenuReader.toMenu(stored).value!;
        expect(menu.id).toBe("abc123#0002");
        expect(menu.menuId).toBe("abc123");
        expect(menu.version).toBe(2);
        expect(menu.status).toBe("draft");
        expect(menu.systemStamp).toBeNull();
        expect(menu.language).toBeUndefined();
        expect(menu.tree).toEqual(tree);
        expect(menu.settings).toEqual({ a: 1 });
        expect(menu.savedBy).toEqual(identity);
    });

    it("writes systemStamp only when set, clears it on null", () => {
        const out = menus.toStorage({ title: "A", systemStamp: undefined });
        expect("systemStamp" in out).toBe(false);
        expect(menus.toStorage({ systemStamp: null })).toEqual({ systemStamp: null });
        expect(menus.toStorage({ systemStamp: "s1" })).toEqual({ systemStamp: "s1" });
    });

    it("reads missing tree and settings as empty", () => {
        const stored = menus.toStoredMenu(createEntry<NavigationMenuValues>({ title: "Main" }));
        const menu = StoredMenuReader.toMenu(stored).value!;
        expect(menu.tree).toEqual([]);
        expect(menu.settings).toEqual({});
    });

    it("maps unknown status to draft", () => {
        const unknownStatus = "other" as unknown as CmsEntry["status"];
        const menu = menus.toStoredMenu(
            createEntry<NavigationMenuValues>({ title: "Main" }, { status: unknownStatus })
        );
        expect(menu.status).toBe("draft");
    });

    it("throws on corrupt tree JSON", () => {
        const read = () =>
            menus.toStoredMenu(
                createEntry<NavigationMenuValues>({ title: "Main", nodes: "{oops" })
            );
        expect(read).toThrow(NavigationMenuPersistenceError);
        try {
            read();
        } catch (error) {
            expect(error).toBeInstanceOf(NavigationMenuPersistenceError);
            if (error instanceof NavigationMenuPersistenceError) {
                expect(error.code).toBe("NavigationMenus/Menu/PersistenceError");
            }
        }
    });
});

describe("NavigationMenuGroupTransformer", () => {
    it("round trips a group", () => {
        const group = {
            groupId: "abc123",
            rootMenuId: "abc123",
            slug: "main",
            duplicating: false
        };
        const values = groups.toStorage(group);
        const stored = values as NavigationMenuGroupValues;
        const entry = createEntry(stored);
        expect(groups.fromStorage(entry)).toEqual(group);
    });

    it("round trips the duplicate fields", () => {
        const group = {
            groupId: "abc123",
            rootMenuId: "abc123",
            slug: "main",
            duplicating: true,
            duplicateOf: "old123",
            duplicateTaskId: "task-1"
        };
        const values = groups.toStorage(group);
        const stored = values as NavigationMenuGroupValues;
        const entry = createEntry(stored);
        expect(groups.fromStorage(entry)).toEqual(group);
    });

    it("reads a group stored without the duplicate fields as not duplicating", () => {
        const values = groups.toStorage({ groupId: "abc123", rootMenuId: "abc123", slug: "main" });
        const stored = values as NavigationMenuGroupValues;
        const entry = createEntry(stored);
        const group = groups.fromStorage(entry);
        expect(group.duplicating).toBe(false);
        expect(group.duplicateOf).toBeUndefined();
        expect(group.duplicateTaskId).toBeUndefined();
    });
});

describe("NavigationMenuSettingsTransformer", () => {
    it("round trips a settings record", () => {
        const values = settings.toStorage({ menuId: "abc123", groupId: "g1", syncMode: "draft" });
        const stored = values as NavigationMenuSettingsValues;
        const entry = createEntry(stored);
        const record = settings.fromStorage(entry);
        expect(record).toEqual({
            menuId: "abc123",
            groupId: "g1",
            source: undefined,
            syncMode: "draft",
            clonedSourceHash: undefined,
            adoptRequestedAt: undefined
        });
    });

    it("clears on null and skips undefined", () => {
        expect(settings.toStorage({ source: null, syncMode: null })).toEqual({
            source: null,
            syncMode: null
        });
        expect(settings.toStorage({ source: undefined })).toEqual({});
    });

    it("reads unknown syncMode as undefined", () => {
        const record = settings.fromStorage(
            createEntry<NavigationMenuSettingsValues>({
                menuId: "a",
                groupId: "g",
                syncMode: "bogus"
            })
        );
        expect(record.syncMode).toBeUndefined();
    });
});

describe("NavigationMenuSyncStateTransformer", () => {
    it("round trips every field", () => {
        const state = {
            menuId: "abc123",
            lastSyncedSourceHash: "hash",
            pendingStamp: "p1",
            nextStamp: "n1",
            adoptHandledAt: "2026-01-01T00:00:00.000Z",
            systemSavedOn: "2026-01-02T00:00:00.000Z",
            systemWrites: { "abc123#0002": "2026-01-02T00:00:00.000Z" }
        };
        const values = syncStates.toStorage(state);
        const entry = createEntry(values);
        expect(syncStates.fromStorage(entry)).toEqual(state);
    });

    it("reads cleared and missing values as undefined", () => {
        const record = syncStates.fromStorage(
            createEntry<NavigationMenuSyncStateValues>({
                menuId: "a",
                lastSyncedSourceHash: null,
                pendingStamp: ""
            })
        );
        expect(record).toEqual({
            menuId: "a",
            lastSyncedSourceHash: undefined,
            pendingStamp: undefined,
            nextStamp: undefined,
            adoptHandledAt: undefined,
            systemSavedOn: undefined,
            systemWrites: {}
        });
    });

    it("reads an empty systemWrites value as an empty map", () => {
        const record = syncStates.fromStorage(
            createEntry<NavigationMenuSyncStateValues>({ menuId: "a", systemWrites: "" })
        );
        expect(record.systemWrites).toEqual({});
    });

    it("clears on null and skips undefined", () => {
        expect(
            syncStates.toStorage({
                menuId: "a",
                pendingStamp: null,
                nextStamp: undefined,
                systemSavedOn: null
            })
        ).toEqual({
            menuId: "a",
            pendingStamp: null,
            systemSavedOn: null
        });
    });
});

describe("NavigationMenuGroupRequestTransformer", () => {
    it("round trips the sync request maps and defaults them to empty", () => {
        const at = "2026-01-01T00:00:00.000Z";
        const values = requests.toStorage({
            groupKey: "g1",
            syncRequestedAt: { c1: at },
            syncSuggestedAt: { c2: at }
        });
        const stored = values as NavigationMenuGroupRequestValues;
        const entry = createEntry(stored);
        const record = requests.fromStorage(entry);
        expect(record.syncRequestedAt).toEqual({ c1: at });
        expect(record.syncSuggestedAt).toEqual({ c2: at });

        const empty = requests.fromStorage(
            createEntry<NavigationMenuGroupRequestValues>({ groupKey: "g1" })
        );
        expect(empty.syncRequestedAt).toEqual({});
        expect(empty.syncSuggestedAt).toEqual({});
    });
});

describe("NavigationMenuGroupOwnerTransformer", () => {
    it("round trips syncHandledAt and syncErrors and defaults them to empty", () => {
        const at = "2026-01-01T00:00:00.000Z";
        const values = owners.toStorage({
            groupKey: "g1",
            syncHandledAt: { c1: at },
            syncErrors: { c1: { message: "boom", at } }
        });
        const stored = values as NavigationMenuGroupOwnerValues;
        const entry = createEntry(stored);
        const record = owners.fromStorage(entry);
        expect(record.syncHandledAt).toEqual({ c1: at });
        expect(record.syncErrors).toEqual({ c1: { message: "boom", at } });

        const empty = owners.fromStorage(
            createEntry<NavigationMenuGroupOwnerValues>({ groupKey: "g1" })
        );
        expect(empty.syncHandledAt).toEqual({});
        expect(empty.syncErrors).toEqual({});
    });
});

describe("NavigationMenuBuildTransformer", () => {
    it("round trips the flat node list and reads a record without it as empty", () => {
        const build: NavigationMenuBuild = {
            menuId: "abc123",
            groupId: "g1",
            slug: "main",
            fingerprint: { nodeTypes: {}, nodeFields: "", settings: "", contributions: {} },
            resolvedNodes: [
                {
                    id: "node-aaa1",
                    parentId: null,
                    type: "group",
                    title: "Parent",
                    url: null,
                    path: null,
                    generated: false,
                    extensions: {}
                },
                {
                    id: "node-aaa1:one",
                    parentId: "node-aaa1",
                    type: "external",
                    title: "Child",
                    url: "/child",
                    path: "/child",
                    generated: true,
                    extensions: {}
                }
            ],
            nodeIssues: {},
            generatedWatchIds: [],
            targetTitles: "{}",
            builtAt: "2026-01-01T00:00:00.000Z"
        };

        const values = builds.toStorage(build) as NavigationMenuBuildValues;
        const entry = createEntry(values);
        expect(builds.fromStorage(entry)).toEqual(build);

        const { resolvedNodes: _resolvedNodes, ...older } = values;
        const olderEntry = createEntry(older as NavigationMenuBuildValues);
        expect(builds.fromStorage(olderEntry).resolvedNodes).toEqual([]);
    });
});

describe("models", () => {
    it("registers private models with the expected publishing setup", async () => {
        const { container: appContainer } = await useHandler().handle();
        const getModel = appContainer.resolve(GetModelRepository);

        const expected: Array<[string, boolean]> = [
            [NAVIGATION_MENU_MODEL_ID, true],
            [NAVIGATION_MENU_GROUP_MODEL_ID, false],
            [NAVIGATION_MENU_SETTINGS_MODEL_ID, false]
        ];

        for (const [modelId, publishing] of expected) {
            const result = await getModel.execute(modelId);
            expect(result.isOk()).toBe(true);
            expect(result.value.isPrivate).toBe(true);
            expect(isPublishingEnabled(result.value)).toBe(publishing);
        }
    });
});
