import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { CopyTreeRemapper } from "~/api/domain/CopyTreeRemapper.js";
import type { CopyTreeRemapperInput } from "~/api/domain/CopyTreeRemapper.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import type { MappedNodeData } from "~/api/domain/MappedNodeData.js";

const node = (
    id: string,
    data: Record<string, unknown>,
    extra: Partial<NavigationMenuNode> = {},
    children: NavigationMenuNode[] = []
): NavigationMenuNode => {
    const base = { id, type: "testPage", data, children, ...extra };
    return base as NavigationMenuNode;
};

const sourceTree = [node("s1", { page: "en-1" }), node("s2", { page: "en-2" }), node("s3", {})];

const buildInput = (
    copyTree: NavigationMenuNode[],
    deadNodeIds: string[] = []
): CopyTreeRemapperInput => ({
    copyTree,
    sourceTree,
    deadNodeIds
});

describe("CopyTreeRemapper", () => {
    it("re-targets and clears a missingTranslation node", () => {
        const copyTree = [
            node(
                "c1",
                { page: "en-1" },
                { sourceNodeId: "s1", missingTranslation: true, targetTitle: "About us" }
            )
        ];
        const input = buildInput(copyTree);
        expect(CopyTreeRemapper.candidates(input).map(n => n.id)).toEqual(["s1"]);

        const mapped: MappedNodeData = new Map([["s1", { data: { page: "de-1" } }]]);
        const { tree, changed } = CopyTreeRemapper.remap(input, mapped);
        const result = MenuTree.flatten(tree).find(node => node.id === "c1")!;
        expect(changed).toBe(true);
        expect(result.data).toEqual({ page: "de-1" });
        expect(result.targetTitle).toBeUndefined();
        expect(result.missingTranslation).toBeUndefined();
        expect(result.changedBySync).toBe(true);
    });

    it("a dead node whose mapping equals its data takes the title without counting as changed", () => {
        const copyTree = [node("c1", { page: "de-1" }, { sourceNodeId: "s1", targetTitle: "Alt" })];
        const input = buildInput(copyTree, ["c1"]);
        expect(CopyTreeRemapper.candidates(input).map(n => n.id)).toEqual(["s1"]);

        const mapped: MappedNodeData = new Map([["s1", { data: { page: "de-1" }, title: "Neu" }]]);
        const { tree, changed } = CopyTreeRemapper.remap(input, mapped);
        expect(changed).toBe(false);
        expect(tree).toEqual([{ ...copyTree[0], targetTitle: "Neu" }]);
    });

    it("keeps a dead node without an equivalent", () => {
        const copyTree = [node("c1", { page: "de-1" }, { sourceNodeId: "s1" })];
        const input = buildInput(copyTree, ["c1"]);

        const mappings: MappedNodeData[] = [new Map([["s1", null]]), new Map()];
        for (const mapped of mappings) {
            const { tree, changed } = CopyTreeRemapper.remap(input, mapped);
            expect(changed).toBe(false);
            expect(tree).toEqual(copyTree);
        }
    });

    it("never treats a tombstone as a candidate", () => {
        const copyTree = [
            node("c1", {}, { sourceNodeId: "s1", excludedFromSync: true, missingTranslation: true })
        ];
        const input = buildInput(copyTree, ["c1"]);
        expect(CopyTreeRemapper.candidates(input)).toEqual([]);

        const mapped: MappedNodeData = new Map([["s1", { data: { page: "de-1" } }]]);
        const { tree, changed } = CopyTreeRemapper.remap(input, mapped);
        expect(changed).toBe(false);
        expect(tree).toEqual(copyTree);
    });

    it("skips a node whose source node is gone and unflagged nodes", () => {
        const copyTree = [
            node("c1", {}, { sourceNodeId: "gone", missingTranslation: true }),
            node("c2", { page: "x" }, { sourceNodeId: "s2" }),
            node("c3", {}, { missingTranslation: true })
        ];
        const input = buildInput(copyTree);
        expect(CopyTreeRemapper.candidates(input)).toEqual([]);

        const mapped: MappedNodeData = new Map([
            ["s2", { data: { page: "de-2" } }],
            ["gone", { data: { page: "de-g" } }]
        ]);
        const { tree, changed } = CopyTreeRemapper.remap(input, mapped);
        expect(changed).toBe(false);
        expect(tree).toEqual(copyTree);
    });

    it("skips a node whose source sits inside a tombstoned source subtree", () => {
        const tombstoned = [
            node("t1", {}, { excludedFromSync: true }, [node("s9", { page: "en-9" })])
        ];
        const copyTree = [
            node("c1", { page: "en-9" }, { sourceNodeId: "s9", missingTranslation: true })
        ];
        const input: CopyTreeRemapperInput = { copyTree, sourceTree: tombstoned, deadNodeIds: [] };
        expect(CopyTreeRemapper.candidates(input)).toEqual([]);

        const mapped: MappedNodeData = new Map([["s9", { data: { page: "de-9" } }]]);
        const { tree, changed } = CopyTreeRemapper.remap(input, mapped);
        expect(changed).toBe(false);
        expect(tree).toEqual(copyTree);
    });

    it("re-maps nested candidates", () => {
        const copyTree = [
            node("c0", {}, {}, [
                node("c1", { page: "en-1" }, { sourceNodeId: "s1", missingTranslation: true })
            ])
        ];
        const mapped: MappedNodeData = new Map([["s1", { data: { page: "de-1" } }]]);
        const { tree } = CopyTreeRemapper.remap(buildInput(copyTree), mapped);
        expect(MenuTree.flatten(tree).find(node => node.id === "c1")!.data).toEqual({
            page: "de-1"
        });
    });
});
