import { describe, it, expect } from "vitest";
import { GetModelRepository } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { isPublishingEnabled } from "@webiny/api-headless-cms/exports/api/cms/model.js";
import type { CmsEntry } from "@webiny/api-headless-cms/types/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NavigationMenuTransformersFeature } from "~/api/features/Transformers/feature.js";
import {
    NavigationMenuTransformer,
    NavigationMenuGroupTransformer,
    NavigationMenuSettingsTransformer
} from "~/api/features/Transformers/abstractions.js";
import { groupRecordId, settingsRecordId } from "~/api/domain/recordIds.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import {
    NAVIGATION_MENU_MODEL_ID,
    NAVIGATION_MENU_GROUP_MODEL_ID,
    NAVIGATION_MENU_SETTINGS_MODEL_ID
} from "~/api/domain/constants.js";
import type { NavigationMenuValues } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuGroupValues } from "~/api/domain/NavigationMenuGroup.js";
import type { NavigationMenuSettingsValues } from "~/api/domain/NavigationMenuSettingsRecord.js";
import { Container } from "@webiny/di";

const identity = { id: "id-1", displayName: "John", type: "admin" };

const createEntry = <T>(values: T, overrides: Partial<CmsEntry<T>> = {}): CmsEntry<T> =>
    ({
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
    }) as CmsEntry<T>;

const container = new Container();
NavigationMenuTransformersFeature.register(container);
const menus = container.resolve(NavigationMenuTransformer);
const groups = container.resolve(NavigationMenuGroupTransformer);
const settings = container.resolve(NavigationMenuSettingsTransformer);

describe("record ids", () => {
    it("derives group and settings record ids", () => {
        expect(groupRecordId("abc123")).toBe("g-abc123");
        expect(settingsRecordId("abc123")).toBe("s-abc123");
    });
});

describe("NavigationMenuTransformer", () => {
    const tree = [
        {
            id: "node-aaa1",
            type: "group",
            title: "Parent",
            children: [{ id: "node-bbb2", type: "external", title: "Child", children: [] }]
        }
    ] as any;

    it("round trips a menu with a 2-level tree", () => {
        const values = menus.toStorage({ title: "Main", tree, settings: { a: 1 } });
        expect(typeof values.tree).toBe("string");
        expect(values).not.toHaveProperty("systemStamp");

        const menu = menus.fromStorage(createEntry(values as NavigationMenuValues));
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

    it("writes systemStamp only when present", () => {
        expect(menus.toStorage({ systemStamp: "stamp" })).toEqual({ systemStamp: "stamp" });
    });

    it("reads missing tree and settings as empty", () => {
        const menu = menus.fromStorage(createEntry<NavigationMenuValues>({ title: "Main" }));
        expect(menu.tree).toEqual([]);
        expect(menu.settings).toEqual({});
    });

    it("maps unknown status to draft", () => {
        const menu = menus.fromStorage(
            createEntry<NavigationMenuValues>({ title: "Main" }, { status: "other" as any })
        );
        expect(menu.status).toBe("draft");
    });

    it("throws on corrupt tree JSON", () => {
        expect(() =>
            menus.fromStorage(createEntry<NavigationMenuValues>({ title: "Main", tree: "{oops" }))
        ).toThrow(NavigationMenuPersistenceError);
    });
});

describe("NavigationMenuGroupTransformer", () => {
    it("round trips a group", () => {
        const group = { groupId: "abc123", rootMenuId: "abc123", slug: "main" };
        const values = groups.toStorage(group);
        expect(groups.fromStorage(createEntry(values as NavigationMenuGroupValues))).toEqual(group);
    });
});

describe("NavigationMenuSettingsTransformer", () => {
    it("round trips a settings record with editorWatchIds defaulting to []", () => {
        const values = settings.toStorage({ menuId: "abc123", groupId: "g1", syncMode: "draft" });
        const record = settings.fromStorage(createEntry(values as NavigationMenuSettingsValues));
        expect(record).toEqual({
            menuId: "abc123",
            groupId: "g1",
            source: undefined,
            syncMode: "draft",
            editorWatchIds: [],
            clonedSourceHash: undefined,
            adoptRequestedAt: undefined
        });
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
