import type { FlaggedPositionVm } from "./abstractions.js";

export interface FlaggedWalkInput {
    /** Every node id in display order. */
    orderedIds: string[];
    /** The nodes to walk, in display order: the shown flagged nodes or the shown filter matches. */
    candidates: string[];
    selectedId: string | null;
}

/** Walks a list of candidate nodes from the selected node, in display order. */
export class FlaggedWalk {
    private readonly positions = new Map<string, number>();
    private readonly selectedPosition: number;

    private constructor(private readonly input: FlaggedWalkInput) {
        input.orderedIds.forEach((id, index) => this.positions.set(id, index));
        const selectedId = input.selectedId;
        this.selectedPosition = selectedId === null ? -1 : (this.positions.get(selectedId) ?? -1);
    }

    static from(input: FlaggedWalkInput): FlaggedWalk {
        return new FlaggedWalk(input);
    }

    /** The first candidate after the selection, wrapping to the first; null without candidates. */
    next(): string | null {
        const candidates = this.input.candidates;
        if (candidates.length === 0) {
            return null;
        }
        return this.nextAfter() ?? candidates[0];
    }

    /** The last candidate before the selection, wrapping to the last; null without candidates. */
    previous(): string | null {
        const candidates = this.input.candidates;
        if (candidates.length === 0) {
            return null;
        }
        const reversed = [...candidates].reverse();
        return reversed.find(id => this.positionOf(id) < this.selectedPosition) ?? reversed[0];
    }

    /** The first candidate after the selection; no wrapping. */
    nextAfter(): string | null {
        const found = this.input.candidates.find(id => this.positionOf(id) > this.selectedPosition);
        return found ?? null;
    }

    /** `index` is 1-based and null when the selection is not a candidate. */
    position(): FlaggedPositionVm {
        const selectedId = this.input.selectedId;
        const index = selectedId === null ? -1 : this.input.candidates.indexOf(selectedId);
        return { index: index < 0 ? null : index + 1, total: this.input.candidates.length };
    }

    private positionOf(id: string): number {
        return this.positions.get(id) ?? -1;
    }
}
