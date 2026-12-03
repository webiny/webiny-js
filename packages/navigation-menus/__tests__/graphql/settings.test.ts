import { describe, it, expect } from "vitest";
import { useGraphQLHandler } from "~tests/helpers/useGraphQLHandler.js";
import {
    TestEntryTemplateSettingsField,
    TestOverrideNodeType,
    TestTemplateSettingsField
} from "~tests/helpers/settings.js";
import {
    CREATE_MENU,
    GET_MENU_EFFECTIVE_SETTINGS,
    GET_SETTINGS,
    LIST_NODE_TYPES,
    LIST_SETTINGS_FIELDS,
    UPDATE_MENU,
    UPDATE_SETTINGS
} from "./menuQueries.js";

describe("Navigation settings GraphQL", () => {
    const handler = useGraphQLHandler({
        register: container => {
            container.register(TestTemplateSettingsField);
            container.register(TestEntryTemplateSettingsField);
            container.register(TestOverrideNodeType);
        }
    });

    const run = async (query: string, variables?: Record<string, any>) => {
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
            "NAVIGATION_SETTINGS_STALE"
        );
    });

    it("rejects an invalid baseUrl", async () => {
        const state = (await run(GET_SETTINGS)).data.navigationMenus.getSettings.data;
        const response = await run(UPDATE_SETTINGS, {
            input: { hash: state.hash, global: { baseUrl: "nope" } }
        });
        expect(response.data.navigationMenus.updateSettings.error.code).toBe(
            "NAVIGATION_MENU_VALIDATION_ERROR"
        );
    });

    it("lists settings fields", async () => {
        const fields = (await run(LIST_SETTINGS_FIELDS)).data.navigationMenus.listSettingsFields
            .data;
        for (const key of ["baseUrl", "trailingSlash"]) {
            const field = fields.find((f: any) => f.key === key);
            expect(field.group).toBe("Website");
            expect(typeof field.description).toBe("string");
        }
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
        expect(data.levels.map((l: any) => l.level)).toEqual(["menu", "global"]);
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
        expect(types.find((t: any) => t.type === "testOverride").overridableSettings).toEqual([
            { overrideKey: "template", settingKey: "test.template" },
            { overrideKey: "entryUrlTemplate", settingKey: "cms.entryUrlTemplate" }
        ]);
        expect(types.find((t: any) => t.type === "group").overridableSettings).toEqual([]);
    });
});
