import { describe, it, expect } from "vitest";
import { z } from "zod";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NavigationNodeType } from "@webiny/api-core/features/navigationMenus/index.js";
import type {
    NavigationMenuNode,
    NavigationResolvedSettings
} from "@webiny/api-core/features/navigationMenus/index.js";

const emptySettings: NavigationResolvedSettings = {
    levels: [],
    value: () => undefined,
    source: () => undefined
};

class TestNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "test";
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

const createNode = (type: string): NavigationMenuNode => ({
    id: "node-123456",
    type,
    data: {},
    extensions: {},
    children: []
});

const getRegistry = async (register?: (container: any) => void) => {
    const { container } = await useHandler({ register }).handle();
    return container.resolve(NodeTypeRegistry) as NodeTypeRegistry.Interface;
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
        expect(
            await registry.get("external")!.resolve([node], { settings: () => emptySettings })
        ).toEqual([{ nodeId: node.id, live: true }]);
    });

    it("resolves group and external nodes", async () => {
        const registry = await getRegistry();
        const group = registry.get("group")!;
        const node = createNode("group");
        expect(group.titleRequired(node)).toBe(true);
        expect(await group.resolve([node], { settings: () => emptySettings })).toEqual([
            { nodeId: node.id, live: true }
        ]);

        const external = registry.get("external")!;
        const link = { ...createNode("external"), data: { url: "https://webiny.com" } };
        expect(await external.resolve([link], { settings: () => emptySettings })).toEqual([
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
});
