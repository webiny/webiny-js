import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeType } from "~/api/contracts/index.js";
import { MenuTreeCloner } from "~/api/domain/MenuTreeCloner.js";
import type { MenuTreeClonerInput } from "~/api/domain/MenuTreeCloner.js";
import type { NodeTypeLookup } from "~/api/domain/NodeTypeLookup.js";
import type { MappedNodeData } from "~/api/domain/MappedNodeData.js";
import { NodeTextHash } from "~/api/domain/NodeTextHash.js";

interface TypeStub {
    languageAware: boolean;
}

const stubs: Record<string, TypeStub> = {
    group: { languageAware: false },
    testPage: { languageAware: true },
    testLink: { languageAware: false },
    testList: { languageAware: false }
};

const getType: NodeTypeLookup = type =>
    stubs[type] as unknown as NavigationNodeType.Interface | undefined;

const node = (
    partial: Partial<NavigationMenuNode> & { id: string; type: string }
): NavigationMenuNode => {
    return { data: {}, extensions: {}, children: [], ...partial };
};

const input = (
    sourceTree: NavigationMenuNode[],
    mapped: MappedNodeData = new Map()
): MenuTreeClonerInput => ({ sourceTree, mapped, getType, translatableFieldIds: ["seoTitle"] });

describe("MenuTreeCloner", () => {
    it("flags a titled group", () => {
        const [clone] = MenuTreeCloner.cloneTree(
            input([node({ id: "a", type: "group", title: "About" })])
        );
        expect(clone.needsTranslation).toBe(true);
        expect(clone.sourceNodeId).toBe("a");
    });

    it("uses mapped data for a titleless language-aware node, no flag", () => {
        const mapped: MappedNodeData = new Map([["a", { pageId: "de-1" }]]);
        const [clone] = MenuTreeCloner.cloneTree(
            input([node({ id: "a", type: "testPage", data: { pageId: "en-1" } })], mapped)
        );
        expect(clone.data).toEqual({ pageId: "de-1" });
        expect(clone.needsTranslation).toBeUndefined();
        expect(clone.missingTranslation).toBeUndefined();
    });

    it("keeps source data and flags missingTranslation on a null mapping", () => {
        const mapped: MappedNodeData = new Map([["a", null]]);
        const [clone] = MenuTreeCloner.cloneTree(
            input([node({ id: "a", type: "testPage", data: { pageId: "en-1" } })], mapped)
        );
        expect(clone.data).toEqual({ pageId: "en-1" });
        expect(clone.missingTranslation).toBe(true);
    });

    it("treats an absent mapping as unchanged data", () => {
        const [clone] = MenuTreeCloner.cloneTree(
            input([node({ id: "a", type: "testPage", data: { pageId: "en-1" } })])
        );
        expect(clone.data).toEqual({ pageId: "en-1" });
        expect(clone.missingTranslation).toBeUndefined();
    });

    it("flags a titleless non-language-aware node", () => {
        const [clone] = MenuTreeCloner.cloneTree(input([node({ id: "a", type: "testLink" })]));
        expect(clone.needsTranslation).toBe(true);
    });

    it("does not flag an inline list node", () => {
        const [clone] = MenuTreeCloner.cloneTree(
            input([node({ id: "a", type: "testList", expandPlacement: "inline" })])
        );
        expect(clone.needsTranslation).toBeUndefined();
    });

    it("flags a node with overrides or a translatable field", () => {
        const [withOverrides, withField] = MenuTreeCloner.cloneTree(
            input([
                node({ id: "a", type: "testPage", overrides: { prefix: "x" } }),
                node({ id: "b", type: "testPage", extensions: { seoTitle: "Hi" } })
            ])
        );
        expect(withOverrides.needsTranslation).toBe(true);
        expect(withField.needsTranslation).toBe(true);
    });

    it("does not flag empty overrides or empty translatable fields", () => {
        const [clone] = MenuTreeCloner.cloneTree(
            input([
                node({ id: "a", type: "testPage", overrides: {}, extensions: { seoTitle: "" } })
            ])
        );
        expect(clone.needsTranslation).toBeUndefined();
    });

    it("sets sourceTextHash, keeps children and hidden nodes, drops other sync fields", () => {
        const source = node({
            id: "a",
            type: "group",
            title: "A",
            hidden: true,
            changedBySync: true,
            sourceNodeId: "old",
            children: [node({ id: "b", type: "group", title: "B" })]
        });
        const [clone] = MenuTreeCloner.cloneTree(input([source]));
        expect(clone.hidden).toBe(true);
        expect(clone.changedBySync).toBeUndefined();
        expect(clone.sourceNodeId).toBe("a");
        expect(clone.sourceTextHash).toBe(NodeTextHash.from(source, ["seoTitle"]).toString());
        expect(clone.children).toHaveLength(1);
        expect(clone.children[0].sourceNodeId).toBe("b");
    });

    it("does not clone excluded nodes (tombstones)", () => {
        const clones = MenuTreeCloner.cloneTree(
            input([
                node({ id: "a", type: "group", title: "A", excludedFromSync: true }),
                node({ id: "b", type: "group", title: "B" })
            ])
        );
        expect(clones.map(c => c.id)).toEqual(["b"]);
    });

    it("cloneNode returns one node without children", () => {
        const clone = MenuTreeCloner.cloneNode(
            node({
                id: "a",
                type: "group",
                title: "A",
                children: [node({ id: "b", type: "group", title: "B" })]
            }),
            input([])
        );
        expect(clone.children).toEqual([]);
        expect(clone.sourceNodeId).toBe("a");
    });
});
