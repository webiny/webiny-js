import { FieldPath } from "~/shared/FieldPath.js";
import type { TimelineChangeDto } from "./TimelineRecordDto.js";

/**
 * One changeset entry, written for a reader: the field's own name and the fields containing it.
 *
 * The path is read through the shared `FieldPath`, so the timeline and the API's summary prompt
 * name a field the same way.
 *
 * A rolled-up entry past the changeset cap points at a parent rather than a field. It reads as the
 * parent's own name, and the row says how many changes it stands for.
 */
export class ChangeDescription {
    private constructor(
        /** The changed field's own name, as captured when the change was recorded. */
        readonly label: string,
        /**
         * Containing fields, outermost first, humanised from the path's field ids. The record
         * stores only the leaf's label, so an ancestor renamed since reads by its old id.
         */
        readonly ancestors: readonly string[],
        /**
         * One-based position inside a positional list item. Absent for identified items: an id
         * says which block changed, not where it sits now.
         */
        readonly position: number | null,
        readonly operation: string | null
    ) {}

    static of(change: TimelineChangeDto): ChangeDescription {
        const path = FieldPath.parse(change.path);
        const described = path.describe();
        let label = change.label;

        if (label.trim() === "") {
            label = path.leafName();
        }

        return new ChangeDescription(
            label,
            described.ancestors,
            described.position ?? null,
            change.operation ?? null
        );
    }

    static ofAll(changes: readonly TimelineChangeDto[]): ChangeDescription[] {
        return changes.map(change => ChangeDescription.of(change));
    }

    /** Ancestors and label as one phrase: `Sections › Blocks › Title`. */
    text(): string {
        return [...this.ancestors, this.label].join(" › ");
    }

    /** Whether the change was structural (added, removed, moved, replaced) rather than an edit. */
    isStructural(): boolean {
        return this.operation !== null && this.operation !== "";
    }
}
