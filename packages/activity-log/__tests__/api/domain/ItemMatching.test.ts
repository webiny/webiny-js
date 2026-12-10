import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ItemMatching } from "~/api/domain/ItemMatching.js";
import { KeptOrder } from "~/api/domain/KeptOrder.js";
import { ContentHasher } from "~/api/domain/ContentHasher.js";
import { FieldDescriptor } from "~/api/domain/FieldDescriptor.js";
import { object } from "../features/diffEntry/descriptorHelpers.js";
import { scalar } from "../features/diffEntry/descriptorHelpers.js";
import { template } from "../features/diffEntry/descriptorHelpers.js";
import { zone } from "../features/diffEntry/descriptorHelpers.js";

const sections = FieldDescriptor.from(
    object("sections", [scalar("t"), object("child", [scalar("t")])], true)
);

const blocks = FieldDescriptor.from(
    zone("blocks", [template("hero", [scalar("t")]), template("text", [scalar("t")])])
);

/** Matches items the way the differ does: content read through the field's model. */
const between = (before: unknown[], after: unknown[], field = sections): ItemMatching => {
    const hasher = new ContentHasher();
    return ItemMatching.between(before, after, item => hasher.ofItem(field, item));
};

const item = (id: string, values: Record<string, unknown> = {}) => ({ _id: id, ...values });

const pairsOf = (matching: ItemMatching): string[] => {
    return matching.pairs.map(pair => {
        const moved = pair.inOrder ? "" : " moved";
        return `${pair.beforeIndex}->${pair.afterIndex}${moved}`;
    });
};

describe("KeptOrder", () => {
    it("is empty for no values", () => {
        expect(KeptOrder.of([]).toArray()).toEqual([]);
    });

    it("keeps a single value", () => {
        expect(KeptOrder.of([7]).toArray()).toEqual([0]);
    });

    it("keeps everything when already ordered", () => {
        expect(KeptOrder.of([0, 1, 2, 3]).toArray()).toEqual([0, 1, 2, 3]);
    });

    it("drops the one value that broke the order", () => {
        // [2,0,1]: the run 0,1 is longer than the run 2, so position 0 is the odd one out.
        const kept = KeptOrder.of([2, 0, 1]);

        expect(kept.toArray()).toEqual([1, 2]);
        expect(kept.has(0)).toBe(false);
    });

    it("keeps the longest run when a value moved to the end", () => {
        expect(KeptOrder.of([1, 2, 0]).toArray()).toEqual([0, 1]);
    });

    it("keeps one position for a fully reversed sequence", () => {
        expect(KeptOrder.of([3, 2, 1, 0]).size).toBe(1);
    });

    it("requires a strict increase", () => {
        expect(KeptOrder.of([1, 1, 1]).size).toBe(1);
    });
});

describe("ItemMatching", () => {
    describe("pass 1: stable id", () => {
        it("pairs items sharing an id", () => {
            const matching = between([item("a"), item("b")], [item("a"), item("b")]);

            expect(pairsOf(matching)).toEqual(["0->0", "1->1"]);
            expect(matching.added).toEqual([]);
            expect(matching.removed).toEqual([]);
        });

        it("pairs across a reorder and flags the displaced item", () => {
            const matching = between(
                [item("a"), item("b"), item("c")],
                [item("c"), item("a"), item("b")]
            );

            expect(pairsOf(matching)).toEqual(["2->0 moved", "0->1", "1->2"]);
        });

        it("does not reuse one before-item for two identical ids", () => {
            // Duplicating a block copies its ids, so a repeated id is tolerated, not trusted.
            const matching = between([item("dup")], [item("dup"), item("dup")]);

            expect(matching.pairs).toHaveLength(1);
            expect(matching.added).toEqual([1]);
        });
    });

    describe("pass 2: content", () => {
        it("pairs a rewritten id whose content survived", () => {
            const matching = between([item("a", { t: "1" })], [item("x", { t: "1" })]);

            expect(pairsOf(matching)).toEqual(["0->0"]);
        });

        it("pairs id-less items with their newly identified counterparts", () => {
            const matching = between(
                [{ t: "1" }, { t: "2" }],
                [item("a", { t: "1" }), item("b", { t: "2" })]
            );

            expect(pairsOf(matching)).toEqual(["0->0", "1->1"]);
        });

        it("ignores nested ids when comparing content", () => {
            const before = [{ _id: "a", child: { _id: "c1", t: "x" } }];
            const after = [{ _id: "z", child: { _id: "c2", t: "x" } }];

            expect(pairsOf(between(before, after))).toEqual(["0->0"]);
        });

        it("does not pair on content when the template differs", () => {
            const before = [{ _id: "a", _templateId: "hero", t: "x" }];
            const after = [{ _id: "z", _templateId: "text", t: "x" }];

            expect(between(before, after, blocks).pairs).toHaveLength(0);
        });
    });

    describe("pass 3: position", () => {
        it("pairs id-less items that changed", () => {
            expect(pairsOf(between([{ t: "1" }], [{ t: "2" }]))).toEqual(["0->0"]);
        });

        it("refuses to pair when both sides carry ids", () => {
            const matching = between([item("a", { t: "1" })], [item("z", { t: "2" })]);

            expect(matching.pairs).toHaveLength(0);
            expect(matching.added).toEqual([0]);
            expect(matching.removed).toEqual([0]);
        });

        it("pairs when only one side carries an id", () => {
            const matching = between([{ t: "1" }], [item("z", { t: "2" })]);

            expect(pairsOf(matching)).toEqual(["0->0"]);
        });

        it("does not pair non-blocks", () => {
            expect(between([null], [{ t: "1" }]).pairs).toHaveLength(0);
        });
    });

    describe("pass 3 stays within the gaps between confirmed matches", () => {
        it("insert at the top plus an edit lower down: uneven leftovers, one gap each", () => {
            const matching = between(
                [{ t: "A" }, { t: "B" }, { t: "C" }],
                [{ t: "NEW" }, { t: "A" }, { t: "B-edited" }, { t: "C" }]
            );

            // A and C anchor by content. NEW sits before A, so it has no candidate and was added.
            // B pairs with B-edited in the gap between A and C.
            expect(pairsOf(matching)).toEqual(["0->1", "1->2", "2->3"]);
            expect(matching.added).toEqual([0]);
            expect(matching.removed).toEqual([]);
        });

        it("delete plus an edit in one save: two leftovers left, one right", () => {
            const matching = between(
                [{ t: "A" }, { t: "B" }, { t: "C" }, { t: "D" }],
                [{ t: "A" }, { t: "B-edited" }, { t: "D" }]
            );

            expect(pairsOf(matching)).toEqual(["0->0", "1->1", "3->2"]);
            expect(matching.added).toEqual([]);
            expect(matching.removed).toEqual([2]);
        });

        it("does not pair a leftover with one on the far side of an anchor", () => {
            const matching = between([{ t: "GONE" }, { t: "A" }], [{ t: "A" }, { t: "NEW" }]);

            expect(pairsOf(matching)).toEqual(["1->0"]);
            expect(matching.added).toEqual([1]);
            expect(matching.removed).toEqual([0]);
        });

        it("two insertions and an edit in the same gap keep the counts right", () => {
            const matching = between(
                [{ t: "A" }, { t: "B" }, { t: "C" }],
                [{ t: "A" }, { t: "N1" }, { t: "N2" }, { t: "B-edited" }, { t: "C" }]
            );

            // Which leftover counts as the edited one is arbitrary without identity; the counts hold.
            expect(matching.pairs).toHaveLength(3);
            expect(matching.added).toHaveLength(2);
            expect(matching.removed).toEqual([]);
        });

        it("edits either side of an untouched block stay in their own gaps", () => {
            const matching = between(
                [{ t: "A" }, { t: "KEEP" }, { t: "B" }],
                [{ t: "A-edited" }, { t: "KEEP" }, { t: "B-edited" }]
            );

            expect(pairsOf(matching)).toEqual(["0->0", "1->1", "2->2"]);
            expect(matching.added).toEqual([]);
            expect(matching.removed).toEqual([]);
        });

        it("zips within the trailing gap after the last anchor", () => {
            const matching = between([{ t: "A" }, { t: "B" }], [{ t: "A" }, { t: "B-edited" }]);

            expect(pairsOf(matching)).toEqual(["0->0", "1->1"]);
        });

        it("zips within the leading gap before the first anchor", () => {
            const matching = between(
                [{ t: "A" }, { t: "KEEP" }],
                [{ t: "A-edited" }, { t: "KEEP" }]
            );

            expect(pairsOf(matching)).toEqual(["0->0", "1->1"]);
        });
    });

    describe("additions and removals", () => {
        it("reports a leftover after-item as added", () => {
            expect(between([item("a")], [item("a"), item("b")]).added).toEqual([1]);
        });

        it("reports a leftover before-item as removed", () => {
            expect(between([item("a"), item("b")], [item("a")]).removed).toEqual([1]);
        });

        it("handles both lists being empty", () => {
            const matching = between([], []);

            expect(matching.pairs).toEqual([]);
            expect(matching.added).toEqual([]);
            expect(matching.removed).toEqual([]);
        });

        it("reports every item as added when the before list is empty", () => {
            expect(between([], [item("a"), item("b")]).added).toEqual([0, 1]);
        });

        it("reports every item as removed when the after list is empty", () => {
            expect(between([item("a"), item("b")], []).removed).toEqual([0, 1]);
        });
    });

    describe("insertion does not cascade", () => {
        it("flags no moves when one item is inserted in the middle", () => {
            const matching = between(
                [item("a"), item("b"), item("c")],
                [item("a"), item("n"), item("b"), item("c")]
            );

            expect(matching.pairs.every(pair => pair.inOrder)).toBe(true);
            expect(matching.added).toEqual([1]);
        });

        it("flags no moves when one item is removed from the middle", () => {
            const matching = between([item("a"), item("b"), item("c")], [item("a"), item("c")]);

            expect(matching.pairs.every(pair => pair.inOrder)).toBe(true);
            expect(matching.removed).toEqual([1]);
        });
    });
});
