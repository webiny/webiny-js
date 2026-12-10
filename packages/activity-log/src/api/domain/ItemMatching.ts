import type { ContentHash } from "./ContentHash.js";
import { FieldValue } from "./FieldValue.js";
import { KeptOrder } from "./KeptOrder.js";

/** An item's content, leaving out its identity. */
export type ContentOf = (item: unknown) => ContentHash;

export interface MatchedPair {
    beforeIndex: number;
    afterIndex: number;
    /** True when the item kept its place relative to the other items on both sides. */
    inOrder: boolean;
}

interface Anchor {
    beforeIndex: number;
    afterIndex: number;
}

/**
 * How the items of a list before a save pair up with its items after, in three passes of
 * decreasing confidence:
 *
 * 1. **By stable id.** First unused match wins: ids are unique only within one list, and
 *    duplicating a block copies its nested ids.
 * 2. **By content**, among what is left. This covers an import that rewrote every id, and an entry
 *    written before stable ids saved for the first time after: in both, an unmatched item with the
 *    same content as an unmatched item on the other side is that item.
 * 3. **By position, within the gaps between confirmed matches.** Lists without ids reach this pass
 *    on every ordinary edit, which would otherwise read as a removal plus an addition.
 *
 * Whatever is left after the three passes was added or removed.
 */
export class ItemMatching {
    private readonly beforeItems: unknown[];
    private readonly afterItems: unknown[];
    private readonly before: FieldValue[];
    private readonly after: FieldValue[];
    private readonly contentOf: ContentOf;
    private readonly usedBefore = new Set<number>();
    private matched: MatchedPair[] = [];
    private addedIndices: number[] = [];
    private removedIndices: number[] = [];

    private constructor(beforeItems: unknown[], afterItems: unknown[], contentOf: ContentOf) {
        this.beforeItems = beforeItems;
        this.afterItems = afterItems;
        this.contentOf = contentOf;
        this.before = beforeItems.map(item => FieldValue.from(item));
        this.after = afterItems.map(item => FieldValue.from(item));
    }

    /** `contentOf` decides what "same content" means; only the model knows which ids to ignore. */
    static between(
        beforeItems: unknown[],
        afterItems: unknown[],
        contentOf: ContentOf
    ): ItemMatching {
        const matching = new ItemMatching(beforeItems, afterItems, contentOf);

        const unmatchedById = matching.matchById();
        const unmatchedByContent = matching.matchByContent(unmatchedById);
        matching.matchByPosition(unmatchedByContent);
        matching.settle();

        return matching;
    }

    /** Matched items, in their order after the save. */
    get pairs(): MatchedPair[] {
        return this.matched;
    }

    /** Indices into the list after the save, ascending. */
    get added(): number[] {
        return this.addedIndices;
    }

    /** Indices into the list before the save, ascending. */
    get removed(): number[] {
        return this.removedIndices;
    }

    /** Pass 1. Returns the after-indices it left unmatched. */
    private matchById(): number[] {
        const beforeById = new Map<string, number[]>();

        this.before.forEach((item, index) => {
            const id = item.itemId();
            if (id === undefined) {
                return;
            }
            const bucket = beforeById.get(id) ?? [];
            bucket.push(index);
            beforeById.set(id, bucket);
        });

        const unmatched: number[] = [];

        this.after.forEach((item, afterIndex) => {
            const id = item.itemId();
            let candidates: number[] = [];
            if (id !== undefined) {
                candidates = beforeById.get(id) ?? [];
            }

            if (!this.pairWithFirstUnused(candidates, afterIndex)) {
                unmatched.push(afterIndex);
            }
        });

        return unmatched;
    }

    /** Pass 2. Returns the after-indices it left unmatched. */
    private matchByContent(afterIndices: number[]): number[] {
        const beforeByContent = new Map<string, number[]>();

        this.beforeItems.forEach((item, index) => {
            if (this.usedBefore.has(index)) {
                return;
            }
            const hash = this.contentOf(item).toString();
            const bucket = beforeByContent.get(hash) ?? [];
            bucket.push(index);
            beforeByContent.set(hash, bucket);
        });

        const unmatched: number[] = [];

        for (const afterIndex of afterIndices) {
            const hash = this.contentOf(this.afterItems[afterIndex]).toString();
            const candidates = beforeByContent.get(hash) ?? [];

            if (!this.pairWithFirstUnused(candidates, afterIndex)) {
                unmatched.push(afterIndex);
            }
        }

        return unmatched;
    }

    /**
     * Pass 3. Leftovers pair only with leftovers in the same gap between confirmed matches.
     *
     * A flat zip over all leftovers pairs across the matches that separate them: insert a block at
     * the top and edit one lower down, and the inserted block pairs with the edited block's
     * original. That reports changes inside a block that was just inserted, and the block that did
     * change as an addition. Only the matches that kept their order can bound gaps; one that moved
     * would make the gaps overlap.
     *
     * Inside a gap nothing tells the candidates apart, so they pair in order. That keeps the counts
     * of edits, additions and removals right and leaves which leftover is "the same item" arbitrary,
     * which is the honest answer without identity.
     */
    private matchByPosition(afterIndices: number[]): void {
        let beforeLow = -1;
        let afterLow = -1;

        for (const anchor of this.anchors()) {
            this.zipGap(afterIndices, beforeLow, anchor.beforeIndex, afterLow, anchor.afterIndex);
            beforeLow = anchor.beforeIndex;
            afterLow = anchor.afterIndex;
        }

        this.zipGap(afterIndices, beforeLow, this.before.length, afterLow, this.after.length);
    }

    /** The confirmed matches that kept their order, in after-order. */
    private anchors(): Anchor[] {
        const ordered = [...this.matched].sort((a, b) => a.afterIndex - b.afterIndex);
        const beforeIndices = ordered.map(pair => pair.beforeIndex);
        const backbone = KeptOrder.of(beforeIndices);

        return ordered.filter((_, position) => backbone.has(position));
    }

    private zipGap(
        afterIndices: number[],
        beforeLow: number,
        beforeHigh: number,
        afterLow: number,
        afterHigh: number
    ): void {
        const candidates: number[] = [];
        for (let index = beforeLow + 1; index < beforeHigh; index++) {
            if (!this.usedBefore.has(index)) {
                candidates.push(index);
            }
        }

        const targets = afterIndices.filter(index => index > afterLow && index < afterHigh);
        let cursor = 0;

        for (const afterIndex of targets) {
            const beforeIndex = candidates[cursor];

            // A candidate that can't pair stays: a later item in the same gap may take it.
            if (beforeIndex !== undefined && this.canZip(beforeIndex, afterIndex)) {
                this.pair(beforeIndex, afterIndex);
                cursor++;
                continue;
            }

            this.addedIndices.push(afterIndex);
        }
    }

    /**
     * Only blocks zip, and only when identity is silent. When both carry ids and neither id nor
     * content matched, they are different blocks: a removal plus an addition.
     */
    private canZip(beforeIndex: number, afterIndex: number): boolean {
        const before = this.before[beforeIndex]!;
        const after = this.after[afterIndex]!;

        if (!before.isBlock() || !after.isBlock()) {
            return false;
        }

        return before.itemId() === undefined || after.itemId() === undefined;
    }

    /** Orders the result, and decides which matches moved, across every match in after-order. */
    private settle(): void {
        this.removedIndices = [];
        for (let index = 0; index < this.before.length; index++) {
            if (!this.usedBefore.has(index)) {
                this.removedIndices.push(index);
            }
        }

        this.addedIndices.sort((a, b) => a - b);

        const ordered = [...this.matched].sort((a, b) => a.afterIndex - b.afterIndex);
        const beforeIndices = ordered.map(pair => pair.beforeIndex);
        const keptInPlace = KeptOrder.of(beforeIndices);

        this.matched = ordered.map((pair, position) => {
            return { ...pair, inOrder: keptInPlace.has(position) };
        });
    }

    private pairWithFirstUnused(candidates: number[], afterIndex: number): boolean {
        const beforeIndex = candidates.find(candidate => !this.usedBefore.has(candidate));
        if (beforeIndex === undefined) {
            return false;
        }
        this.pair(beforeIndex, afterIndex);
        return true;
    }

    private pair(beforeIndex: number, afterIndex: number): void {
        this.usedBefore.add(beforeIndex);
        this.matched.push({ beforeIndex, afterIndex, inOrder: true });
    }
}
