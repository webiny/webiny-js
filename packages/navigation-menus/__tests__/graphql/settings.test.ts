import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler.js";
import { TestEntryTemplateSettingsField } from "~tests/helpers/settings.js";
import { TestOverrideNodeType } from "~tests/helpers/settings.js";
import { TestPreviewSettingsField } from "~tests/helpers/settings.js";
import { TestTemplateSettingsField } from "~tests/helpers/settings.js";
import { previewCalls } from "~tests/helpers/settings.js";
import { CREATE_MENU } from "./menuQueries.js";
import { GET_MENU_EFFECTIVE_SETTINGS } from "./menuQueries.js";
import { GET_SETTINGS } from "./menuQueries.js";
import { LIST_NODE_TYPES } from "./menuQueries.js";
import { LIST_SETTING_PLACEHOLDERS } from "./menuQueries.js";
import { LIST_SETTINGS_FIELDS } from "./menuQueries.js";
import { PREVIEW_SETTING } from "./menuQueries.js";
import { UPDATE_MENU } from "./menuQueries.js";
import { UPDATE_SETTINGS } from "./menuQueries.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";

interface KeyRow {
    key: string;
}

interface LevelRow {
    level: string;
}

interface TypeRow {
    type: string;
}

describe("Navigation settings GraphQL", () => {
    const handler = useGraphQLHandler({
        register: container => {
            container.register(TestTemplateSettingsField);
            container.register(TestEntryTemplateSettingsField);
            container.register(TestOverrideNodeType);
            container.register(TestPreviewSettingsField);
        }
    });

    const run = async (query: string, variables?: Record<string, unknown>) => {
        const [response] = await handler.invoke({ body: { query, variables } });
        return response;
    };

    it("round-trips get, update and get", async () => {
        const first = (await run(GET_SETTINGS)).data.navigationMenus.getSettings.data;
        expect(first.settings).toEqual({ global: {}, languages: {} });

        const updated = (
            await run(UPDATE_SETTINGS, {
                input: { hash: first.hash, global: { baseUrl: "https://a.com" } }
            })
        ).data.navigationMenus.updateSettings.data;
        expect(updated.settings.global).toEqual({ baseUrl: "https://a.com" });
        expect(updated.warnings).toEqual([]);

        const second = (await run(GET_SETTINGS)).data.navigationMenus.getSettings.data;
        expect(second.settings.global).toEqual({ baseUrl: "https://a.com" });
        expect(second.hash).toBe(updated.hash);
    });

    it("rejects a stale hash", async () => {
        const response = await run(UPDATE_SETTINGS, {
            input: { hash: "stale", global: { trailingSlash: "add" } }
        });
        expect(response.data.navigationMenus.updateSettings.error.code).toBe(
            "NavigationMenus/Settings/Stale"
        );
    });

    it("rejects an invalid baseUrl", async () => {
        const state = (await run(GET_SETTINGS)).data.navigationMenus.getSettings.data;
        const response = await run(UPDATE_SETTINGS, {
            input: { hash: state.hash, global: { baseUrl: "nope" } }
        });
        expect(response.data.navigationMenus.updateSettings.error.code).toBe(
            "NavigationMenus/Menu/ValidationError"
        );
    });

    it("lists settings fields", async () => {
        const fields = (await run(LIST_SETTINGS_FIELDS)).data.navigationMenus.listSettingsFields
            .data;
        for (const key of ["baseUrl", "trailingSlash"]) {
            const field = fields.find((f: KeyRow) => f.key === key);
            expect(field.group).toBe("Website");
            expect(typeof field.description).toBe("string");
        }
    });

    describe("placeholders and preview", () => {
        const context = { modelId: "article" };
        const placeholders = async (key: string, variables?: Record<string, unknown>) =>
            (await run(LIST_SETTING_PLACEHOLDERS, { key, ...variables })).data.navigationMenus
                .listSettingPlaceholders;
        const preview = async (key: string, value: string, extra?: Record<string, unknown>) =>
            (await run(PREVIEW_SETTING, { key, value, ...extra })).data.navigationMenus
                .previewSetting;

        it("returns the placeholders of a field with the given key and context", async () => {
            const result = await placeholders("test.preview", { context });
            expect(result.error).toBeNull();
            expect(result.data).toEqual([
                {
                    key: "test.preview",
                    label: JSON.stringify(context),
                    kind: "text",
                    uniquePerEntry: true,
                    warning: { code: "titleField", message: "Changes on rename." }
                },
                {
                    key: "language",
                    label: "Language",
                    kind: "date",
                    uniquePerEntry: false,
                    warning: null
                }
            ]);
        });

        it("treats a missing or non-object context as an empty object", async () => {
            for (const variables of [{}, { context: [1] }, { context: "x" }]) {
                const result = await placeholders("test.preview", variables);
                expect(result.data[0].label).toBe("{}");
            }
        });

        it("previews a value with the parsed value, key and context", async () => {
            previewCalls.length = 0;
            const result = await preview("test.preview", "/a/{x}", { context });
            expect(result.error).toBeNull();
            expect(result.data).toEqual({
                url: "https://example.com/a/{x}",
                reason: null,
                placeholder: JSON.stringify(context),
                errors: [],
                warnings: [{ code: "lastPublishedOn", message: "Changes on republish." }]
            });
            expect(previewCalls).toEqual([{ key: "test.preview", value: "/a/{x}", context }]);
        });

        it("passes the parsed (trimmed) value to preview", async () => {
            previewCalls.length = 0;
            const result = await preview("test.preview", " /a/{x} ", { context });
            expect(result.error).toBeNull();
            expect(previewCalls).toEqual([{ key: "test.preview", value: "/a/{x}", context }]);
        });

        it("returns invalidTemplate without calling preview when the schema rejects", async () => {
            previewCalls.length = 0;
            const result = await preview("test.preview", "//host/x");
            expect(result.error).toBeNull();
            expect(result.data).toEqual({
                url: null,
                reason: "invalidTemplate",
                placeholder: null,
                errors: ["Must not start with two slashes."],
                warnings: []
            });
            const rejected = await preview("test.preview", "no-slash");
            expect(rejected.data.errors).toEqual(["Must start with a slash."]);
            expect(previewCalls).toEqual([]);
        });

        it("returns NavigationMenus/Menu/NotFound for an unknown key, a field without the method and an invalid key", async () => {
            for (const key of ["test.unknown", "test.template", "not a key", "a..b"]) {
                expect((await placeholders(key)).error.code).toBe("NavigationMenus/Menu/NotFound");
                expect((await preview(key, "/x")).error.code).toBe("NavigationMenus/Menu/NotFound");
            }
        });

        it("returns the code of an error thrown by the field", async () => {
            const failed = await placeholders("test.preview", { context: { fail: true } });
            expect(failed.data).toBeNull();
            expect(failed.error.code).toBe("PREVIEW_TEST_ERROR");
            const thrown = await preview("test.preview", "/throw");
            expect(thrown.data).toBeNull();
            expect(thrown.error.code).toBe("PREVIEW_TEST_ERROR");
        });

        it("allows settings read only and rejects an identity without menu and settings read", async () => {
            const invokeAs = async (
                permissions: SecurityPermission[],
                query: string,
                variables: Record<string, unknown>
            ) => {
                const restricted = useGraphQLHandler({
                    permissions,
                    register: container => {
                        container.register(TestPreviewSettingsField);
                    }
                });
                const [response] = await restricted.invoke({ body: { query, variables } });
                return response.data.navigationMenus;
            };
            const settingsRead = [{ name: "navigationMenus.settings", rwd: "r" }];
            const placeholderVars = { key: "test.preview" };
            const previewVars = { key: "test.preview", value: "/x" };

            const allowed = await invokeAs(
                settingsRead,
                LIST_SETTING_PLACEHOLDERS,
                placeholderVars
            );
            expect(allowed.listSettingPlaceholders.error).toBeNull();
            const allowedPreview = await invokeAs(settingsRead, PREVIEW_SETTING, previewVars);
            expect(allowedPreview.previewSetting.error).toBeNull();

            const denied = await invokeAs([], LIST_SETTING_PLACEHOLDERS, placeholderVars);
            expect(denied.listSettingPlaceholders.error.code).toBe(
                "NavigationMenus/Menu/NotAuthorized"
            );
            const deniedPreview = await invokeAs([], PREVIEW_SETTING, previewVars);
            expect(deniedPreview.previewSetting.error.code).toBe(
                "NavigationMenus/Menu/NotAuthorized"
            );
        });
    });

    it("returns effective settings with their source", async () => {
        const state = (await run(GET_SETTINGS)).data.navigationMenus.getSettings.data;
        await run(UPDATE_SETTINGS, {
            input: { hash: state.hash, global: { baseUrl: "https://g.com" } }
        });
        const created = (await run(CREATE_MENU, { input: { title: "Main", slug: "main" } })).data
            .navigationMenus.createMenu.data;
        await run(UPDATE_MENU, {
            input: {
                menuId: created.menu.menuId,
                token: created.token,
                settings: { trailingSlash: "add" }
            }
        });
        const data = (await run(GET_MENU_EFFECTIVE_SETTINGS, { menuId: created.menu.menuId })).data
            .navigationMenus.getMenuEffectiveSettings.data;
        expect(data.values).toEqual([
            { key: "baseUrl", value: "https://g.com", source: "global" },
            { key: "trailingSlash", value: "add", source: "menu" }
        ]);
        expect(data.levels.map((l: LevelRow) => l.level)).toEqual(["menu", "global"]);
    });

    it("returns warnings on updateMenu and overridableSettings on node types", async () => {
        const created = (await run(CREATE_MENU, { input: { title: "Warn", slug: "warn" } })).data
            .navigationMenus.createMenu.data;
        const response = await run(UPDATE_MENU, {
            input: {
                menuId: created.menu.menuId,
                token: created.token,
                tree: [
                    {
                        id: "node-aaaaaa",
                        type: "testOverride",
                        title: "Node",
                        data: {},
                        overrides: { template: "/same" },
                        extensions: {},
                        children: []
                    }
                ]
            }
        });
        const warnings = response.data.navigationMenus.updateMenu.data.warnings;
        expect(warnings).toHaveLength(1);
        expect(warnings[0]).toMatchObject({
            level: "node",
            nodeId: "node-aaaaaa",
            key: "template",
            code: "sameTemplate"
        });

        const types = (await run(LIST_NODE_TYPES)).data.navigationMenus.listNodeTypes.data;
        expect(types.find((t: TypeRow) => t.type === "testOverride").overridableSettings).toEqual([
            { overrideKey: "template", settingKey: "test.template" },
            { overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }
        ]);
        expect(types.find((t: TypeRow) => t.type === "group").overridableSettings).toEqual([]);
    });
});
