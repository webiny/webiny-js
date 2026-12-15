import type { FlaggedPositionVm } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";

/** The node form's walk text: "Node 2 of 5 flagged", "5 flagged" or "" without flagged nodes. */
export class FlaggedText {
    private constructor(private readonly position: FlaggedPositionVm | null) {}

    static from(position: FlaggedPositionVm | null): FlaggedText {
        return new FlaggedText(position);
    }

    toString(): string {
        const position = this.position;
        if (!position || position.total === 0) {
            return "";
        }
        if (position.index === null) {
            return `${position.total} flagged`;
        }
        return `Node ${position.index} of ${position.total} flagged`;
    }
}
