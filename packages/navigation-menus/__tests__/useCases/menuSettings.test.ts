import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { beforeEach } from "vitest";
import type { Container } from "@webiny/di";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { useHandler } from "~tests/helpers/useHandler.js";
import { tokenOf } from "~tests/helpers/menus.js";
import { TestEntryTemplateSettingsField } from "~tests/helpers/settings.js";
import { TestOverrideNodeType } from "~tests/helpers/settings.js";
import { TestTemplateSettingsField } from "~tests/helpers/settings.js";
import { templateValidateCalls } from "~tests/helpers/settings.js";
import { CreateMenuUseCase } from "~/api/features/CreateMenu/abstractions/index.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import { UpdateMenuRepository } from "~/api/features/UpdateMenu/abstractions/index.js";
import { UpdateMenuUseCase } from "~/api/features/UpdateMenu/abstractions/index.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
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

interface ValidationErrorData {
    issues: NavigationMenuValidationIssue[];
}

interface ValidationErrorLike {
    data: ValidationErrorData;
}

const issuesOf = (error: unknown): NavigationMenuValidationIssue[] => {
    const validationError = error as ValidationErrorLike;
    return validationError.data.issues;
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
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        expect(issuesOf(result.error).map(issue => issue.path)).toEqual(["settings.baseUrl"]);
    });

    it("rejects more than 500 menu settings", async () => {
        const { container, menuId, update } = await setup();
        const settings: Record<string, unknown> = {};
        for (let index = 0; index < 501; index++) {
            settings[`k${index}`] = index;
        }
        const result = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            settings
        });
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const issues = issuesOf(result.error);
        expect(issues).toHaveLength(1);
        expect(issues[0].path).toBe("settings");
        expect(issues[0].message).toBe("At most 500 settings per level.");
    });

    it("rejects an invalid node override and returns warnings", async () => {
        const { container, menuId, update } = await setup();
        const invalid = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            tree: [overrideNode({ template: "x" })]
        });
        expect(invalid.error!.code).toBe("NavigationMenus/Menu/ValidationError");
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
        const stale = overrideNode({ template: 5 });
        const written = await container.resolve(UpdateMenuRepository).execute({
            menuId,
            settings: { ghost: 1 },
            nodes: FlatNodes.flatten([stale])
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
        const stale = overrideNode({ template: 5 });
        const written = await container.resolve(UpdateMenuRepository).execute({
            menuId,
            nodes: FlatNodes.flatten([stale])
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

    it("keeps null overrides of an unregistered node type", async () => {
        const { container, menuId, update } = await setup();
        const result = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            tree: [overrideNode({ a: null }, {}, "unknownType")]
        });
        expect(result.isOk()).toBe(true);
        expect((await storedMenu(container, menuId)).tree[0].overrides).toEqual({ a: null });
    });

    it("returns a menu-level warning without a node id", async () => {
        const { container, menuId, update } = await setup();
        const result = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            settings: { "test.template": "/same" }
        });
        expect(result.isOk()).toBe(true);
        expect(result.value!.warnings).toEqual([
            {
                level: "menu",
                key: "test.template",
                code: "sameTemplate",
                message: "Same template."
            }
        ]);
        const warnings = result.value!.warnings ?? [];
        expect(warnings.some(warning => Object.hasOwn(warning, "nodeId"))).toBe(false);
    });

    it("rejects a __proto__ override key without changing the prototype", async () => {
        const { container, menuId, update } = await setup();
        const overrides: Record<string, unknown> = JSON.parse('{"__proto__": "/x"}');
        const result = await update.execute({
            menuId,
            token: await tokenOf(container, menuId),
            tree: [overrideNode(overrides)]
        });
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        const issues = issuesOf(result.error);
        expect(issues).toHaveLength(1);
        expect(issues[0].code).toBe("notOverridable");
        expect(issues[0].path).toBe(`nodes.${NODE_ID}.overrides.__proto__`);
        expect(Object.getPrototypeOf(overrides)).toBe(Object.prototype);
        expect(Object.getPrototypeOf({})).toBe(Object.prototype);
    });

    it("validates node overrides on create", async () => {
        const { container } = await setup();
        const result = await container.resolve(CreateMenuUseCase).execute({
            title: "Other",
            slug: "other",
            tree: [overrideNode({ template: "x" })]
        });
        expect(result.error!.code).toBe("NavigationMenus/Menu/ValidationError");
        expect(issuesOf(result.error).map(issue => issue.path)).toEqual([
            `nodes.${NODE_ID}.overrides.template`
        ]);
    });
});
