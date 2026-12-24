import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { z } from "zod";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationNodeTypeContext } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationOverridableSetting } from "~/api/contracts/index.js";
import type { NavigationResolvedSettings } from "~/api/contracts/index.js";
import type { Container } from "@webiny/di";

const emptySettings: NavigationResolvedSettings = {
    levels: [],
    value: () => undefined,
    source: () => undefined
};

class TestNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type: string = "test";
    public readonly label = "Test";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = z.object({}).strict();
    public titleRequired() {
        return false;
    }
    public allowsChildren() {
        return false;
    }
    public watchIds() {
        return [];
    }
    public async resolve(nodes: NavigationMenuNode[]) {
        return nodes.map(node => ({ nodeId: node.id, live: true }));
    }
}

const TestNodeType = NavigationNodeType.createImplementation({
    implementation: TestNodeTypeImpl,
    dependencies: []
});

class DuplicateOverrideKeyNodeTypeImpl
    extends TestNodeTypeImpl
    implements NavigationNodeType.Interface
{
    public override readonly type = "dupOverride";
    public readonly overridableSettings: NavigationOverridableSetting[] = [
        { overrideKey: "template", settingKey: "test.a" },
        { overrideKey: "template", settingKey: "test.b" }
    ];
}

const DuplicateOverrideKeyNodeType = NavigationNodeType.createImplementation({
    implementation: DuplicateOverrideKeyNodeTypeImpl,
    dependencies: []
});

class DuplicateSettingKeyNodeTypeImpl
    extends TestNodeTypeImpl
    implements NavigationNodeType.Interface
{
    public override readonly type = "dupSetting";
    public readonly overridableSettings: NavigationOverridableSetting[] = [
        { overrideKey: "a", settingKey: "test.template" },
        { overrideKey: "b", settingKey: "test.template" }
    ];
}

const DuplicateSettingKeyNodeType = NavigationNodeType.createImplementation({
    implementation: DuplicateSettingKeyNodeTypeImpl,
    dependencies: []
});

class InvalidSettingKeyNodeTypeImpl
    extends TestNodeTypeImpl
    implements NavigationNodeType.Interface
{
    public override readonly type = "badSetting";
    public readonly overridableSettings: NavigationOverridableSetting[] = [
        { overrideKey: "a", settingKey: "bad key" }
    ];
}

const InvalidSettingKeyNodeType = NavigationNodeType.createImplementation({
    implementation: InvalidSettingKeyNodeTypeImpl,
    dependencies: []
});

const createNode = (type: string): NavigationMenuNode => ({
    id: "node-123456",
    type,
    data: {},
    extensions: {},
    children: []
});

const getRegistry = async (register?: (container: Container) => void) => {
    const { container } = await useHandler({ register }).handle();
    return container.resolve(NodeTypeRegistry);
};

const context: NavigationNodeTypeContext = {
    settings: () => emptySettings,
    once: (_key, read) => read()
};

describe("NodeTypeRegistry", () => {
    it("lists the core node types", async () => {
        const registry = await getRegistry();
        expect(
            registry
                .list()
                .map(t => t.type)
                .sort()
        ).toEqual(["external", "group"]);
    });

    it("returns undefined for an unknown type", async () => {
        const registry = await getRegistry();
        expect(registry.get("nope")).toBeUndefined();
    });

    it("validates external node data", async () => {
        const registry = await getRegistry();
        const schema = registry.get("external")!.dataSchema;
        expect(schema.safeParse({}).success).toBe(false);
        expect(schema.safeParse({ url: "https://webiny.com" }).success).toBe(true);
        expect(schema.safeParse({ url: "x", extra: 1 }).success).toBe(false);
    });

    it("gives one plain message for a missing or empty external url", async () => {
        const registry = await getRegistry();
        const schema = registry.get("external")!.dataSchema;
        const inputs = [{}, { url: "" }];

        for (const input of inputs) {
            const result = schema.safeParse(input);

            expect(result.success).toBe(false);
            expect(result.error!.issues.map(issue => [issue.path, issue.message])).toEqual([
                [["url"], "Enter a URL."]
            ]);
        }
    });

    it("rejects unsafe external urls", async () => {
        const registry = await getRegistry();
        const schema = registry.get("external")!.dataSchema;
        expect(schema.safeParse({ url: "javascript:alert(1)" }).success).toBe(false);
        expect(schema.safeParse({ url: "/products" }).success).toBe(true);
        expect(schema.safeParse({ url: "mailto:a@b.c" }).success).toBe(true);
    });

    it("resolves an unsafe stored external url without a url", async () => {
        const registry = await getRegistry();
        const node = { ...createNode("external"), data: { url: "javascript:alert(1)" } };
        expect(await registry.get("external")!.resolve([node], context)).toEqual([
            { nodeId: node.id, live: true }
        ]);
    });

    it("resolves group and external nodes", async () => {
        const registry = await getRegistry();
        const group = registry.get("group")!;
        const node = createNode("group");
        expect(group.titleRequired(node)).toBe(true);
        expect(await group.resolve([node], context)).toEqual([{ nodeId: node.id, live: true }]);

        const external = registry.get("external")!;
        const link = { ...createNode("external"), data: { url: "https://webiny.com" } };
        expect(await external.resolve([link], context)).toEqual([
            { nodeId: link.id, live: true, url: "https://webiny.com" }
        ]);
    });

    it("includes node types registered by other packages", async () => {
        const registry = await getRegistry(container => container.register(TestNodeType));
        expect(registry.list().map(t => t.type)).toContain("test");
    });

    it("throws on duplicate type ids", async () => {
        await expect(
            getRegistry(container => {
                container.register(TestNodeType);
                container.register(TestNodeType);
            })
        ).rejects.toThrow(/test/);
    });

    it("throws on a duplicate override key within one type", async () => {
        await expect(
            getRegistry(container => container.register(DuplicateOverrideKeyNodeType))
        ).rejects.toThrow(
            'Navigation node type "dupOverride" lists override key "template" twice.'
        );
    });

    it("throws on a duplicate setting key within one type", async () => {
        await expect(
            getRegistry(container => container.register(DuplicateSettingKeyNodeType))
        ).rejects.toThrow(
            'Navigation node type "dupSetting" lists setting key "test.template" twice.'
        );
    });

    it("throws on an invalid setting key", async () => {
        await expect(
            getRegistry(container => container.register(InvalidSettingKeyNodeType))
        ).rejects.toThrow(
            'Navigation node type "badSetting" has an invalid setting key "bad key".'
        );
    });
});
