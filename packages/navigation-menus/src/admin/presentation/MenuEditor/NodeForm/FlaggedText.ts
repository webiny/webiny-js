import type { FlaggedPositionVm } from "~/admin/presentation/MenuEditor/CopyEditor/abstractions.js";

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
