import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { remapCandidates } from "~/api/domain/remapCopyTree.js";
import { remapCopyTree } from "~/api/domain/remapCopyTree.js";
import type { RemapCopyTreeInput } from "~/api/domain/remapCopyTree.js";
import type { MappedNodeData } from "~/api/domain/MappedNodeData.js";
import { findNode } from "~/api/domain/tree.js";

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
): RemapCopyTreeInput => ({
    copyTree,
    sourceTree,
    deadNodeIds
});

describe("remapCopyTree", () => {
    it("re-targets and clears a missingTranslation node", () => {
        const copyTree = [
            node("c1", { page: "en-1" }, { sourceNodeId: "s1", missingTranslation: true })
        ];
        const input = buildInput(copyTree);
        expect(remapCandidates(input).map(n => n.id)).toEqual(["s1"]);

        const mapped: MappedNodeData = new Map([["s1", { page: "de-1" }]]);
        const { tree, changed } = remapCopyTree(input, mapped);
        const result = findNode(tree, "c1")!;
        expect(changed).toBe(true);
        expect(result.data).toEqual({ page: "de-1" });
        expect(result.missingTranslation).toBeUndefined();
        expect(result.changedBySync).toBe(true);
    });

    it("leaves a dead node whose mapping equals its data unchanged", () => {
        const copyTree = [node("c1", { page: "de-1" }, { sourceNodeId: "s1" })];
        const input = buildInput(copyTree, ["c1"]);
        expect(remapCandidates(input).map(n => n.id)).toEqual(["s1"]);

        const mapped: MappedNodeData = new Map([["s1", { page: "de-1" }]]);
        const { tree, changed } = remapCopyTree(input, mapped);
        expect(changed).toBe(false);
        expect(tree).toEqual(copyTree);
    });

    it("keeps a dead node without an equivalent", () => {
        const copyTree = [node("c1", { page: "de-1" }, { sourceNodeId: "s1" })];
        const input = buildInput(copyTree, ["c1"]);

        for (const mapped of [new Map([["s1", null]]), new Map()] as MappedNodeData[]) {
            const { tree, changed } = remapCopyTree(input, mapped);
            expect(changed).toBe(false);
            expect(tree).toEqual(copyTree);
        }
    });

    it("never treats a tombstone as a candidate", () => {
        const copyTree = [
            node("c1", {}, { sourceNodeId: "s1", excludedFromSync: true, missingTranslation: true })
        ];
        const input = buildInput(copyTree, ["c1"]);
        expect(remapCandidates(input)).toEqual([]);

        const mapped: MappedNodeData = new Map([["s1", { page: "de-1" }]]);
        const { tree, changed } = remapCopyTree(input, mapped);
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
        expect(remapCandidates(input)).toEqual([]);

        const mapped: MappedNodeData = new Map([
            ["s2", { page: "de-2" }],
            ["gone", { page: "de-g" }]
        ]);
        const { tree, changed } = remapCopyTree(input, mapped);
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
        const input: RemapCopyTreeInput = { copyTree, sourceTree: tombstoned, deadNodeIds: [] };
        expect(remapCandidates(input)).toEqual([]);

        const mapped: MappedNodeData = new Map([["s9", { page: "de-9" }]]);
        const { tree, changed } = remapCopyTree(input, mapped);
        expect(changed).toBe(false);
        expect(tree).toEqual(copyTree);
    });

    it("re-maps nested candidates", () => {
        const copyTree = [
            node("c0", {}, {}, [
                node("c1", { page: "en-1" }, { sourceNodeId: "s1", missingTranslation: true })
            ])
        ];
        const mapped: MappedNodeData = new Map([["s1", { page: "de-1" }]]);
        const { tree } = remapCopyTree(buildInput(copyTree), mapped);
        expect(findNode(tree, "c1")!.data).toEqual({ page: "de-1" });
    });
});
