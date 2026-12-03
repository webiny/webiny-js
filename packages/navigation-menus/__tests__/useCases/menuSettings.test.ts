import { describe, it, expect, beforeEach } from "vitest";
import type { Container } from "@webiny/di";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { tokenOf } from "~tests/helpers/menus.js";
import {
    TestEntryTemplateSettingsField,
    TestOverrideNodeType,
    TestTemplateSettingsField,
    templateValidateCalls
} from "~tests/helpers/settings.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions.js";
import { UpdateMenuRepository, UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions.js";
import type { NavigationMenuValidationIssue } from "~/api/domain/errors.js";

const NODE_ID = "node-aaaaaa";

const overrideNode = (
    overrides: Record<string, unknown>,
    data: Record<string, unknown> = {},
    type = "testOverride"
): NavigationMenuNode => ({
    id: NODE_ID,
    type,
    title: "Node",
    data,
    overrides,
    extensions: {},
    children: []
});

const setup = async () => {
    const { container } = await useHandler({
        register: c => {
            c.register(TestTemplateSettingsField);
            c.register(TestEntryTemplateSettingsField);
            c.register(TestOverrideNodeType);
        }
    }).handle();
    const menu = (
        await container.resolve(CreateMenuUseCase).execute({ title: "Main", slug: "main" })
    ).value!.menu;
    return { container, menuId: menu.menuId, update: container.resolve(UpdateMenuUseCase) };
};

const issuesOf = (error: unknown): NavigationMenuValidationIssue[] => {
    return (error as { data: { issues: NavigationMenuValidationIssue[] } }).data.issues;
};

const storedMenu = async (container: Container, menuId: string) => {
    return (await container.resolve(GetMenuUseCase).execute({ menuId })).value!.menu;
};

describe("menu settings and node overrides on editor saves", () => {
    beforeEach(() => {
        templateValidateCalls.length = 0;
    });

    it("drops null keys from menu settings", async () => {
        const { container, menuId, update } = await setup();
        const result = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            settings: { baseUrl: "https://a.com", trailingSlash: null }
        });
        expect(result.isOk()).toBe(true);
        expect((await storedMenu(container, menuId)).settings).toEqual({
            baseUrl: "https://a.com"
        });
    });

    it("rejects an invalid menu setting", async () => {
        const { container, menuId, update } = await setup();
        const result = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            settings: { baseUrl: "nope" }
        });
        expect(result.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");
        expect(issuesOf(result.error).map(issue => issue.path)).toEqual(["settings.baseUrl"]);
    });

    it("rejects an invalid node override and returns warnings", async () => {
        const { container, menuId, update } = await setup();
        const invalid = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            tree: [overrideNode({ template: "x" })]
        });
        expect(invalid.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");
        const issues = issuesOf(invalid.error);
        expect(issues).toHaveLength(1);
        expect(issues[0].path).toBe(`nodes.${NODE_ID}.overrides.template`);
        expect(issues[0].nodeId).toBe(NODE_ID);

        const saved = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            tree: [overrideNode({ template: "/same" })]
        });
        expect(saved.isOk()).toBe(true);
        expect(saved.value!.warnings).toEqual([
            {
                level: "node",
                nodeId: NODE_ID,
                key: "template",
                code: "sameTemplate",
                message: "Same template."
            }
        ]);
        expect(templateValidateCalls).toHaveLength(1);
        expect(templateValidateCalls[0][0].key).toBe("test.template");
        expect(templateValidateCalls[0][0].node?.id).toBe(NODE_ID);
    });

    it("rejects an override on a node type that does not allow it", async () => {
        const { container, menuId, update } = await setup();
        const result = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            tree: [overrideNode({ baseUrl: "https://a.com" }, { url: "https://b.com" }, "external")]
        });
        const issues = issuesOf(result.error);
        expect(issues).toHaveLength(1);
        expect(issues[0].code).toBe("notOverridable");
        expect(issues[0].path).toBe(`nodes.${NODE_ID}.overrides.baseUrl`);
    });

    it("rejects an unlisted override key on a node type with overrides", async () => {
        const { container, menuId, update } = await setup();
        const result = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            tree: [overrideNode({ foo: 1 })]
        });
        const issues = issuesOf(result.error);
        expect(issues).toHaveLength(1);
        expect(issues[0].code).toBe("notOverridable");
        expect(issues[0].path).toBe(`nodes.${NODE_ID}.overrides.foo`);
    });

    it("drops null overrides and deletes an emptied overrides object", async () => {
        const { container, menuId, update } = await setup();
        const result = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            tree: [overrideNode({ template: null })]
        });
        expect(result.isOk()).toBe(true);
        const node = (await storedMenu(container, menuId)).tree[0];
        expect(Object.hasOwn(node, "overrides")).toBe(false);
    });

    it("keeps unchanged stale values and validates changed ones", async () => {
        const { container, menuId, update } = await setup();
        const written = await container.resolve(UpdateMenuRepository).execute({
            menuId,
            settings: { ghost: 1 },
            tree: [overrideNode({ template: 5 })]
        });
        expect(written.isOk()).toBe(true);

        const kept = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            title: "Renamed",
            settings: { ghost: 1 },
            tree: [overrideNode({ template: 5 })]
        });
        expect(kept.isOk()).toBe(true);
        const stored = await storedMenu(container, menuId);
        expect(stored.title).toBe("Renamed");
        expect(stored.settings).toEqual({ ghost: 1 });
        expect(stored.tree[0].overrides).toEqual({ template: 5 });

        const changed = await update.execute({
            menuId,
            token: kept.value!.token,
            settings: { ghost: 2 }
        });
        const issues = issuesOf(changed.error);
        expect(issues).toHaveLength(1);
        expect(issues[0].code).toBe("unknownSetting");
        expect(issues[0].path).toBe("settings.ghost");
    });

    it("re-checks all overrides of a node whose data changed", async () => {
        const { container, menuId, update } = await setup();
        const written = await container.resolve(UpdateMenuRepository).execute({
            menuId,
            tree: [overrideNode({ template: 5 })]
        });
        expect(written.isOk()).toBe(true);

        const result = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            tree: [overrideNode({ template: 5 }, { ref: "changed" })]
        });
        const issues = issuesOf(result.error);
        expect(issues).toHaveLength(1);
        expect(issues[0].code).toBe("invalidSetting");
        expect(issues[0].path).toBe(`nodes.${NODE_ID}.overrides.template`);
    });

    it("keeps overrides of an unregistered node type untouched", async () => {
        const { container, menuId, update } = await setup();
        const result = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            tree: [overrideNode({ anything: true }, {}, "unknownType")]
        });
        expect(result.isOk()).toBe(true);
        expect((await storedMenu(container, menuId)).tree[0].overrides).toEqual({
            anything: true
        });
    });

    it("validates node overrides on create", async () => {
        const { container } = await setup();
        const result = await container.resolve(CreateMenuUseCase).execute({
            title: "Other",
            slug: "other",
            tree: [overrideNode({ template: "x" })]
        });
        expect(result.error!.code).toBe("NAVIGATION_MENU_VALIDATION_ERROR");
        expect(issuesOf(result.error).map(issue => issue.path)).toEqual([
            `nodes.${NODE_ID}.overrides.template`
        ]);
    });
});
