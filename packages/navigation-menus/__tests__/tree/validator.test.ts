import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { z } from "zod";
import type { Container } from "@webiny/di";
import { useHandler } from "~tests/helpers/useHandler.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import type { MenuTreeValidatorInput } from "~/api/features/MenuTreeValidator/abstractions.js";
import { NavigationMenuNodeExtension } from "~/exports/api/navigation-menus.js";
import { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";

let counter = 0;
const node = (overrides: Partial<NavigationMenuNode> = {}): NavigationMenuNode => ({
    id: `node-${String(++counter).padStart(6, "0")}`,
    type: "group",
    title: "Title",
    data: {},
    extensions: {},
    children: [],
    ...overrides
});

const chain = (length: number): NavigationMenuNode => {
    let current = node();
    for (let i = 1; i < length; i++) {
        current = node({ children: [current] });
    }
    return current;
};

const calls: string[][] = [];

class ListTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "testList";
    public readonly label = "List";
    public readonly languageAware = false;
    public readonly expands = true;
    public readonly dataSchema = z.object({}).strict();
    public titleRequired() {
        return false;
    }
    public allowsChildren() {
        return true;
    }
    public watchIds() {
        return [];
    }
    public async resolve(nodes: NavigationMenuNode[]) {
        return nodes.map(n => ({ nodeId: n.id, live: true }));
    }
}
const ListType = NavigationNodeType.createImplementation({
    implementation: ListTypeImpl,
    dependencies: []
});

class LeafTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "testLeaf";
    public readonly label = "Leaf";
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
        return nodes.map(n => ({ nodeId: n.id, live: true }));
    }
}
const LeafType = NavigationNodeType.createImplementation({
    implementation: LeafTypeImpl,
    dependencies: []
});

class CheckedTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "testChecked";
    public readonly label = "Checked";
    public readonly languageAware = false;
    public readonly expands = false;
    public readonly dataSchema = z.object({ v: z.number().optional() });
    public titleRequired() {
        return false;
    }
    public allowsChildren() {
        return true;
    }
    public watchIds() {
        return [];
    }
    public async resolve(nodes: NavigationMenuNode[]) {
        return nodes.map(n => ({ nodeId: n.id, live: true }));
    }
    public async validate(nodes: NavigationMenuNode[]) {
        calls.push(nodes.map(n => n.id));
        return nodes.map(n => ({ nodeId: n.id, path: "data.v", message: "Rejected." }));
    }
}
const CheckedType = NavigationNodeType.createImplementation({
    implementation: CheckedTypeImpl,
    dependencies: []
});

class FieldsImpl implements NavigationMenuNodeExtension.Interface {
    public execute(fields: NavigationMenuNodeExtension.Fields) {
        fields.add("weight", f =>
            f
                .type("number")
                .label("Weight")
                .validation(v => v.min(0).max(10))
        );
    }
}
const Fields = NavigationMenuNodeExtension.createImplementation({
    implementation: FieldsImpl,
    dependencies: []
});

class RequiredFieldsImpl implements NavigationMenuNodeExtension.Interface {
    public execute(fields: NavigationMenuNodeExtension.Fields) {
        fields.add("icon", f =>
            f
                .type("text")
                .label("Icon")
                .validation(v => v.required())
        );
    }
}
const RequiredFields = NavigationMenuNodeExtension.createImplementation({
    implementation: RequiredFieldsImpl,
    dependencies: []
});

const run = async (input: MenuTreeValidatorInput, ...register: Array<(c: Container) => void>) => {
    const { container } = await useHandler({
        register: c => register.forEach(fn => fn(c))
    }).handle();
    const validator = container.resolve(MenuTreeValidator);
    return validator.execute(input);
};

const withTypes = (c: Container) => {
    c.register(ListType);
    c.register(CheckedType);
    c.register(LeafType);
};

describe("MenuTreeValidator", () => {
    it("accepts a valid 3-level tree", async () => {
        const tree = [node({ children: [node({ children: [node()] })] })];
        expect(await run({ tree, mode: "editor" })).toEqual([]);
    });

    it("reports invalid shape without descending", async () => {
        const bad = {
            id: "node-shape1",
            type: "group",
            children: [{ nope: true }]
        } as unknown as NavigationMenuNode;
        const issues = await run({ tree: [bad], mode: "editor" });
        expect(issues).toHaveLength(1);
        expect(issues[0].code).toBe("invalidShape");
        const notAnArray = {} as unknown as NavigationMenuNode[];
        const notArray = await run({ tree: notAnArray, mode: "editor" });
        expect(notArray.map(i => i.code)).toEqual(["invalidShape"]);
    });

    it("reports invalid ids", async () => {
        const issues = await run({ tree: [node({ id: "x" })], mode: "editor" });
        expect(issues.map(i => i.code)).toEqual(["invalidId"]);
    });

    it("reports duplicate ids", async () => {
        const a = node();
        const issues = await run({ tree: [a, node({ id: a.id })], mode: "editor" });
        expect(issues).toHaveLength(1);
        expect(issues[0].code).toBe("duplicateId");
        expect(issues[0].nodeId).toBe(a.id);
    });

    it("reports invalid data for known types", async () => {
        const n = node({ type: "external", title: "Ext", data: {} });
        const issues = await run({ tree: [n], mode: "editor" });
        expect(issues).toHaveLength(1);
        expect(issues[0].code).toBe("invalidData");
        expect(issues[0].path.endsWith("data.url")).toBe(true);
    });

    it("requires titles", async () => {
        const n = node({ title: "  " });
        const issues = await run({ tree: [n], mode: "editor" });
        expect(issues.map(i => i.code)).toEqual(["titleRequired"]);
        expect(issues[0].path).toBe(`nodes.${n.id}.title`);
    });

    it("limits title length", async () => {
        const issues = await run({ tree: [node({ title: "a".repeat(201) })], mode: "editor" });
        expect(issues.map(i => i.code)).toEqual(["titleTooLong"]);
    });

    it("accepts ghost nodes as they are", async () => {
        const ghost = node({
            type: "ghost",
            title: undefined,
            data: { anything: [1] },
            overrides: { x: 1 },
            extensions: { y: 2 },
            children: [node({ type: "ghost" })]
        });
        expect(await run({ tree: [ghost], mode: "editor" })).toEqual([]);
        expect(
            await run({ tree: [ghost], mode: "editor" }, c => c.register(RequiredFields))
        ).toEqual([]);
    });

    it("validates children of ghost nodes", async () => {
        const a = node();
        const ghost = node({ type: "ghost", children: [node({ id: a.id })] });
        const issues = await run({ tree: [a, ghost], mode: "editor" });
        expect(issues.map(i => i.code)).toEqual(["duplicateId"]);
    });

    it("validates extensions of known types", async () => {
        const ok = node({ extensions: { weight: undefined } });
        expect(await run({ tree: [ok], mode: "editor" }, c => c.register(Fields))).toEqual([]);
        const bad = node({ extensions: { weight: 99 } });
        const issues = await run({ tree: [bad], mode: "editor" }, c => c.register(Fields));
        expect(issues.map(i => i.code)).toEqual(["invalidField"]);
        expect(issues[0].path).toBe(`nodes.${bad.id}.extensions.weight`);
    });

    it("limits depth in editor mode only", async () => {
        const tree = [chain(11)];
        const deepest = (n: NavigationMenuNode): NavigationMenuNode =>
            n.children.length ? deepest(n.children[0]) : n;
        const issues = await run({ tree, mode: "editor" });
        expect(issues).toHaveLength(1);
        expect(issues[0].code).toBe("maxDepth");
        expect(issues[0].nodeId).toBe(deepest(tree[0]).id);
        expect(await run({ tree, mode: "system" })).toEqual([]);
        expect(await run({ tree, mode: "publish" })).toEqual([]);
    });

    it("stops descending at the first maxDepth issue and caps the structural depth", async () => {
        const deep = [chain(150)];
        const editor = await run({ tree: deep, mode: "editor" });
        expect(editor.filter(i => i.code === "maxDepth")).toHaveLength(1);
        expect(editor.filter(i => i.code === "invalidShape")).toHaveLength(0);

        const system = await run({ tree: deep, mode: "system" });
        expect(system).toHaveLength(1);
        expect(system[0].code).toBe("invalidShape");
        expect(system[0].message).toMatch(/too deep/);
    });

    it("accepts unknown extension and override keys on a known type", async () => {
        const n = node({
            extensions: { notRegistered: 1 },
            overrides: { alsoUnknown: "x" }
        });
        expect(await run({ tree: [n], mode: "editor" }, c => c.register(Fields))).toEqual([]);
    });

    it("does not count nodes of an unknown type towards the list node limit", async () => {
        const lists = Array.from({ length: 20 }, () => node({ type: "testList" }));
        const ghosts = Array.from({ length: 5 }, () => node({ type: "ghost" }));
        expect(await run({ tree: [...lists, ...ghosts], mode: "editor" }, withTypes)).toEqual([]);
    });

    it("accepts 300 nodes at depth 5", async () => {
        const base = chain(4);
        let leaf = base;
        while (leaf.children.length) {
            leaf = leaf.children[0];
        }
        for (let i = 0; i < 300; i++) {
            leaf.children.push(node());
        }
        expect(await run({ tree: [base], mode: "editor" })).toEqual([]);
    });

    it("caps the total number of nodes in every mode, tombstones counted", async () => {
        const nodes = (count: number) =>
            Array.from({ length: count }, (_, i) =>
                node({ excludedFromSync: i % 2 === 0 ? true : undefined })
            );
        for (const mode of ["editor", "system", "structure"] as const) {
            expect(await run({ tree: nodes(2000), previousTree: [], mode })).toEqual([]);
            const issues = await run({ tree: nodes(2001), previousTree: [], mode });
            expect(issues.map(i => i.code)).toEqual(["maxTotalNodes"]);
            expect(issues[0].message).toContain("2000");
        }
    });

    it("limits list nodes in editor mode only", async () => {
        const tree = Array.from({ length: 21 }, () => node({ type: "testList" }));
        const issues = await run({ tree, mode: "editor" }, withTypes);
        expect(issues.map(i => i.code)).toEqual(["maxListNodes"]);
        expect(issues[0].nodeId).toBe(tree[20].id);
        expect(await run({ tree, mode: "system" }, withTypes)).toEqual([]);
    });

    it("calls type validate once for changed nodes only", async () => {
        const a = node({ type: "testChecked", data: { v: 1 } });
        const b = node({ type: "testChecked", data: { v: 2 } });
        const previousTree = [a, b];
        const tree = [a, { ...b, data: { v: 3 } }];
        calls.length = 0;
        const issues = await run({ tree, previousTree, mode: "editor" }, withTypes);
        expect(calls).toEqual([[b.id]]);
        expect(issues).toHaveLength(1);
        expect(issues[0]).toMatchObject({
            code: "invalidData",
            nodeId: b.id,
            path: `nodes.${b.id}.data.v`
        });
        calls.length = 0;
        expect(await run({ tree, previousTree, mode: "system" }, withTypes)).toEqual([]);
        expect(calls).toEqual([]);
    });

    it("calls type validate once with both nodes when two changed nodes are valid", async () => {
        const a = node({ type: "testChecked", data: { v: 1 } });
        const b = node({ type: "testChecked", data: { v: 2 } });
        calls.length = 0;
        await run({ tree: [a, b], previousTree: [], mode: "editor" }, withTypes);
        expect(calls).toEqual([[a.id, b.id]]);
    });

    it("does not pass nodes that failed the data schema to type validate", async () => {
        const valid = node({ type: "testChecked", data: { v: 1 } });
        const invalid = node({ type: "testChecked", data: { v: "not a number" } });
        calls.length = 0;
        const issues = await run(
            { tree: [valid, invalid], previousTree: [], mode: "editor" },
            withTypes
        );
        expect(calls).toEqual([[valid.id]]);
        expect(issues.filter(i => i.nodeId === invalid.id).map(i => i.path)).toEqual([
            `nodes.${invalid.id}.data.v`
        ]);
    });

    it("does not call type validate when nothing changed", async () => {
        const a = node({ type: "testChecked", data: { v: 1 } });
        calls.length = 0;
        expect(await run({ tree: [a], previousTree: [a], mode: "editor" }, withTypes)).toEqual([]);
        expect(calls).toEqual([]);
    });

    it("rejects children on expanding nodes", async () => {
        const n = node({ type: "testList", children: [node()] });
        const issues = await run({ tree: [n], mode: "editor" }, withTypes);
        expect(issues.map(i => i.code)).toEqual(["childrenNotAllowed"]);
    });

    it("rejects children on types that do not allow them", async () => {
        const n = node({ type: "testLeaf", children: [node()] });
        const issues = await run({ tree: [n], mode: "editor" }, withTypes);
        expect(issues.map(i => i.code)).toEqual(["childrenNotAllowed"]);
    });

    it("rejects expandPlacement on non-expanding nodes", async () => {
        const n = node({ expandPlacement: "inline" });
        const issues = await run({ tree: [n], mode: "editor" });
        expect(issues.map(i => i.code)).toEqual(["placementNotAllowed"]);
        const ok = node({ type: "testList", expandPlacement: "inline" });
        expect(await run({ tree: [ok], mode: "editor" }, withTypes)).toEqual([]);
    });

    it("applies the title rule per mode", async () => {
        const tree = [node({ title: "" })];
        expect((await run({ tree, mode: "publish" })).map(i => i.code)).toEqual(["titleRequired"]);
        expect(await run({ tree, mode: "system" })).toEqual([]);
    });

    describe("copies over the editor limits and tombstones", () => {
        const lists = (count: number) =>
            Array.from({ length: count }, () => node({ type: "testList" }));

        it("saves a copy at 23 list nodes when the save adds none", async () => {
            const previousTree = lists(23);
            const tree = previousTree.map((n, i) => (i === 0 ? { ...n, title: "Renamed" } : n));
            expect(await run({ tree, previousTree, mode: "editor" }, withTypes)).toEqual([]);
        });

        it("reports a 24th list node over a copy at 23", async () => {
            const previousTree = lists(23);
            const tree = [...previousTree, ...lists(1)];
            const issues = await run({ tree, previousTree, mode: "editor" }, withTypes);
            expect(issues.map(i => i.code)).toEqual(["maxListNodes"]);
        });

        it("applies the list limit without a previous tree", async () => {
            const issues = await run({ tree: lists(21), mode: "editor" }, withTypes);
            expect(issues.map(i => i.code)).toEqual(["maxListNodes"]);
        });

        it("does not count tombstones towards the list limit", async () => {
            const previousTree = lists(20);
            const tombstones = Array.from({ length: 5 }, () =>
                node({ type: "testList", excludedFromSync: true })
            );
            const tree = [...previousTree, ...tombstones];
            expect(await run({ tree, previousTree, mode: "editor" }, withTypes)).toEqual([]);
        });

        it("saves a copy that is deeper than the limit when the save is not deeper", async () => {
            const previousTree = [chain(12)];
            const issues = await run({ tree: [chain(12)], previousTree, mode: "editor" });
            expect(issues).toEqual([]);
        });

        it("reports a save that is deeper than the previous tree", async () => {
            const previousTree = [chain(12)];
            const issues = await run({ tree: [chain(13)], previousTree, mode: "editor" });
            expect(issues.map(i => i.code)).toEqual(["maxDepth"]);
        });

        it("still checks children when the depth issue is suppressed", async () => {
            const tree = [chain(12)];
            let deepest = tree[0];
            while (deepest.children.length) {
                deepest = deepest.children[0];
            }
            deepest.children.push(node({ title: "x".repeat(201) }));
            const previousTree = [chain(13)];
            const issues = await run({ tree, previousTree, mode: "editor" });
            expect(issues.map(i => i.code)).toEqual(["titleTooLong"]);
        });

        it("checks tombstones for shape and a unique id only, in every mode", async () => {
            const tombstone = node({
                type: "testChecked",
                title: "x".repeat(201),
                data: { v: "wrong" },
                extensions: { icon: undefined },
                expandPlacement: "inline",
                excludedFromSync: true
            });
            for (const mode of ["editor", "system"] as const) {
                expect(
                    await run({ tree: [tombstone], previousTree: [], mode }, withTypes, c =>
                        c.register(RequiredFields)
                    )
                ).toEqual([]);
            }
        });

        it("reports a duplicate id on a tombstone", async () => {
            const first = node();
            const tombstone = node({ id: first.id, excludedFromSync: true });
            const issues = await run({ tree: [first, tombstone], mode: "editor" });
            expect(issues.map(i => i.code)).toEqual(["duplicateId"]);
        });

        it("reports a tombstone with children as an invalid shape, in every mode", async () => {
            const child = node({ type: "testChecked", data: { v: "wrong" } });
            const tombstone = node({ excludedFromSync: true, children: [child] });
            for (const mode of ["editor", "system"] as const) {
                const issues = await run(
                    { tree: [tombstone], previousTree: [], mode },
                    withTypes,
                    c => c.register(RequiredFields)
                );
                expect(issues.map(i => i.code)).toEqual(["invalidShape"]);
                expect(issues[0].nodeId).toBe(tombstone.id);
            }
        });

        it("reports a tombstone with an invalid shape", async () => {
            const tombstone = {
                id: "node-000001",
                excludedFromSync: true
            } as unknown as NavigationMenuNode;
            const issues = await run({
                tree: [tombstone],
                mode: "system"
            });
            expect(issues.map(i => i.code)).toEqual(["invalidShape"]);
        });
    });
});
