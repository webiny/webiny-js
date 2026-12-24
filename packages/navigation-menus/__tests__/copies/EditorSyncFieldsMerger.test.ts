import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { EditorSyncFieldsMerger } from "~/api/domain/EditorSyncFieldsMerger.js";
import { MenuTree } from "~/api/domain/MenuTree.js";

interface NodeInput extends Partial<NavigationMenuNode> {
    id: string;
}

const node = (partial: NodeInput): NavigationMenuNode => ({
    type: "testLink",
    data: {},
    extensions: {},
    children: [],
    ...partial
});

const linked = (partial: NodeInput): NavigationMenuNode =>
    node({ sourceNodeId: partial.id, sourceTextHash: `hash-${partial.id}`, ...partial });

const tombstone = (partial: NodeInput): NavigationMenuNode =>
    linked({ excludedFromSync: true, ...partial });

const merge = (
    tree: NavigationMenuNode[],
    previousTree: NavigationMenuNode[],
    isCopy = true
): NavigationMenuNode[] =>
    EditorSyncFieldsMerger.merge({
        tree,
        previousTree,
        isCopy,
        translatableFieldIds: ["seoTitle"]
    });

const get = (tree: NavigationMenuNode[], id: string): NavigationMenuNode => {
    const found = MenuTree.flatten(tree).find(node => node.id === id);
    if (!found) {
        throw new Error(`Node "${id}" not found.`);
    }
    return found;
};

describe("EditorSyncFieldsMerger", () => {
    it("ignores sourceNodeId, sourceTextHash and excludedFromSync sent by the client", () => {
        const previous = [linked({ id: "a", title: "A" })];
        const result = merge(
            [
                node({
                    id: "a",
                    title: "A",
                    sourceNodeId: "x",
                    sourceTextHash: "forged",
                    excludedFromSync: true
                })
            ],
            previous
        );
        expect(result).toEqual(previous);
    });

    it("never sets needsTranslation, a false value clears it", () => {
        const previous = [
            linked({ id: "a", title: "A" }),
            linked({ id: "b", title: "B", needsTranslation: true, sourceTitleBefore: "Old" })
        ];
        const result = merge(
            [
                linked({ id: "a", title: "A", needsTranslation: true }),
                linked({ id: "b", title: "B", needsTranslation: false, sourceTitleBefore: "Old" })
            ],
            previous
        );
        expect(get(result, "a").needsTranslation).toBeUndefined();
        expect(get(result, "b").needsTranslation).toBeUndefined();
        expect(get(result, "b").sourceTitleBefore).toBeUndefined();
    });

    it("keeps flags the client sends back unchanged", () => {
        const previous = [
            linked({
                id: "a",
                title: "A",
                needsTranslation: true,
                sourceTitleBefore: "Old",
                missingTranslation: true,
                changedBySync: true,
                movedBySync: true
            })
        ];
        expect(merge([node({ id: "a", title: "A" })], previous)).toEqual(previous);
    });

    it("a title edit clears needsTranslation and sourceTitleBefore, a data edit clears missingTranslation", () => {
        const previous = [
            linked({ id: "a", title: "A", needsTranslation: true, sourceTitleBefore: "Old" }),
            linked({ id: "b", data: { url: "/b" }, missingTranslation: true }),
            linked({ id: "c", needsTranslation: true, extensions: { seoTitle: "C" } }),
            linked({ id: "d", needsTranslation: true, missingTranslation: true })
        ];
        const result = merge(
            [
                node({ id: "a", title: "A (de)" }),
                node({ id: "b", data: { url: "/b-de" } }),
                node({ id: "c", extensions: { seoTitle: "C (de)" } }),
                node({ id: "d", hidden: true })
            ],
            previous
        );
        expect(get(result, "a").needsTranslation).toBeUndefined();
        expect(get(result, "a").sourceTitleBefore).toBeUndefined();
        expect(get(result, "b").missingTranslation).toBeUndefined();
        expect(get(result, "c").needsTranslation).toBeUndefined();
        expect(get(result, "d").needsTranslation).toBe(true);
        expect(get(result, "d").missingTranslation).toBe(true);
    });

    it("never sets flags the previous node did not have", () => {
        const previous = [linked({ id: "a", title: "A" })];
        const [result] = merge(
            [
                linked({
                    id: "a",
                    title: "A",
                    needsTranslation: true,
                    missingTranslation: true,
                    changedBySync: true,
                    movedBySync: true
                })
            ],
            previous
        );
        expect(result.needsTranslation).toBeUndefined();
        expect(result.missingTranslation).toBeUndefined();
        expect(result.changedBySync).toBeUndefined();
        expect(result.movedBySync).toBeUndefined();
    });

    it("an overrides edit clears needsTranslation, a type edit clears missingTranslation", () => {
        const previous = [
            linked({ id: "a", needsTranslation: true, sourceTitleBefore: "Old" }),
            linked({ id: "b", missingTranslation: true })
        ];
        const result = merge(
            [node({ id: "a", overrides: { url: "/de" } }), node({ id: "b", type: "testPage" })],
            previous
        );
        expect(get(result, "a").needsTranslation).toBeUndefined();
        expect(get(result, "a").sourceTitleBefore).toBeUndefined();
        expect(get(result, "b").missingTranslation).toBeUndefined();
    });

    it("any edit clears changedBySync and movedBySync", () => {
        const previous = [linked({ id: "a", changedBySync: true, movedBySync: true })];
        const [result] = merge([node({ id: "a", hidden: true })], previous);
        expect(result.changedBySync).toBeUndefined();
        expect(result.movedBySync).toBeUndefined();
        expect(result.sourceNodeId).toBe("a");
    });

    it("a targetTitle change alone keeps changedBySync and movedBySync", () => {
        const previous = [
            linked({ id: "a", targetTitle: "Old", changedBySync: true, movedBySync: true })
        ];
        const [result] = merge([node({ id: "a", targetTitle: "New" })], previous);
        expect(result.targetTitle).toBe("New");
        expect(result.changedBySync).toBe(true);
        expect(result.movedBySync).toBe(true);
    });

    it("a move to another parent clears movedBySync and changedBySync", () => {
        const previous = [
            linked({ id: "p" }),
            linked({
                id: "q",
                children: [linked({ id: "a", changedBySync: true, movedBySync: true })]
            })
        ];
        const result = merge(
            [node({ id: "p", children: [node({ id: "a" })] }), node({ id: "q" })],
            previous
        );
        expect(get(result, "a").movedBySync).toBeUndefined();
        expect(get(result, "a").changedBySync).toBeUndefined();
    });

    it("a reorder clears the flags of the node outside the common order", () => {
        const previous = [
            linked({ id: "a", movedBySync: true }),
            linked({ id: "b" }),
            linked({ id: "c", movedBySync: true })
        ];
        const result = merge([node({ id: "b" }), node({ id: "c" }), node({ id: "a" })], previous);
        expect(get(result, "a").movedBySync).toBeUndefined();
        expect(get(result, "c").movedBySync).toBe(true);
    });

    it("inserting a node above a flagged sibling and deleting another sibling keep the flags", () => {
        const previous = [
            node({ id: "x" }),
            linked({ id: "b", changedBySync: true, movedBySync: true }),
            linked({ id: "c" })
        ];
        const result = merge([node({ id: "new" }), node({ id: "b" }), node({ id: "c" })], previous);
        expect(get(result, "b").changedBySync).toBe(true);
        expect(get(result, "b").movedBySync).toBe(true);
    });

    it("ignores a client edit of a tombstone", () => {
        const stone = tombstone({ id: "t", title: "T" });
        const previous = [linked({ id: "a" }), stone];
        const result = merge(
            [
                node({
                    id: "t",
                    title: "Edited",
                    excludedFromSync: false,
                    children: [node({ id: "n" })]
                }),
                node({ id: "a" })
            ],
            previous
        );
        expect(result).toEqual([linked({ id: "a" }), stone]);
    });

    it("removing a linked node with a linked and a copy-only child gives one tombstone at the end of the root level", () => {
        const previous = [
            linked({
                id: "a",
                title: "A",
                needsTranslation: true,
                sourceTitleBefore: "Old",
                missingTranslation: true,
                changedBySync: true,
                movedBySync: true,
                children: [linked({ id: "b" }), node({ id: "own" })]
            }),
            linked({ id: "c" })
        ];
        const result = merge([node({ id: "c" })], previous);
        expect(result).toEqual([
            linked({ id: "c" }),
            linked({ id: "a", title: "A", excludedFromSync: true })
        ]);
    });

    it("a removed tombstone comes back, previous tombstones first", () => {
        const stone = tombstone({ id: "t" });
        const previous = [linked({ id: "a" }), linked({ id: "b" }), stone];
        const result = merge([node({ id: "b" })], previous);
        expect(result.map(item => item.id)).toEqual(["b", "t", "a"]);
        expect(result[1]).toEqual(stone);
        expect(result[2].excludedFromSync).toBe(true);
    });

    it("keeps the restore pending flag of a tombstone the client sent back without it", () => {
        const stone = tombstone({ id: "t", restorePending: true });
        const previous = [linked({ id: "a" }), stone];
        const result = merge([node({ id: "a" }), tombstone({ id: "t" })], previous);
        expect(result).toEqual([linked({ id: "a" }), stone]);
    });

    it("strips restorePending the client sets on a live or new node", () => {
        const previous = [linked({ id: "a" })];
        const result = merge(
            [
                node({ id: "a", excludedFromSync: true, restorePending: true }),
                node({ id: "new", excludedFromSync: true, restorePending: true })
            ],
            previous
        );
        expect(result).toEqual([linked({ id: "a" }), node({ id: "new" })]);
    });

    it("a removed copy-only node leaves no tombstone", () => {
        const previous = [node({ id: "own" }), linked({ id: "a" })];
        expect(merge([node({ id: "a" })], previous)).toEqual([linked({ id: "a" })]);
    });

    it("a new node loses every sync field", () => {
        const [result] = merge(
            [
                node({
                    id: "new",
                    sourceNodeId: "a",
                    sourceTextHash: "h",
                    sourceTitleBefore: "Old",
                    excludedFromSync: false,
                    needsTranslation: true,
                    missingTranslation: true,
                    changedBySync: true,
                    movedBySync: true
                })
            ],
            []
        );
        expect(result).toEqual(node({ id: "new" }));
    });

    it("isCopy false strips every sync field and drops tombstones", () => {
        const previous = [
            linked({ id: "a", needsTranslation: true, movedBySync: true }),
            tombstone({ id: "t" })
        ];
        const result = merge(
            [
                linked({ id: "a", needsTranslation: true, movedBySync: true }),
                tombstone({ id: "t", children: [node({ id: "n" })] })
            ],
            previous,
            false
        );
        expect(result).toEqual([node({ id: "a" })]);
    });
});
