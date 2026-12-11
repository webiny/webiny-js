import { FieldPath } from "~/shared/FieldPath.js";
import type { ModelFields } from "./ModelFields.js";
import type { ChangesetEntry } from "./types.js";

/**
 * The fields one write changed, capped.
 *
 * A bulk edit, a template swap or the first save after an upgrade can touch every field of a large
 * entry, and a record listing them all is expensive to store and useless to read. Past the cap, the
 * remaining changes collapse into one entry at their nearest common parent. That keeps the record
 * honest: a reader is told more changed and where, instead of seeing a cut-off list that looks
 * complete. When the overflow shares no parent, the entry is the root, labelled empty, which reads
 * as "elsewhere in this entry".
 */
export class Changeset {
    static readonly DEFAULT_MAX_ENTRIES = 100;

    private constructor(
        readonly entries: ChangesetEntry[],
        readonly truncated: boolean
    ) {}

    /**
     * No field changed, or no before-state to compare with. A publish, an unpublish, a move or a
     * trashing changes no field values, and an empty changeset is the honest account of them.
     */
    static empty(): Changeset {
        return new Changeset([], false);
    }

    static capped(
        entries: ChangesetEntry[],
        fields: ModelFields,
        maxEntries: number = Changeset.DEFAULT_MAX_ENTRIES
    ): Changeset {
        if (entries.length <= maxEntries) {
            return new Changeset(entries, false);
        }

        const kept = entries.slice(0, maxEntries);
        const overflow = entries.slice(maxEntries).map(entry => FieldPath.parse(entry.path));
        const parent = FieldPath.commonParent(overflow);
        const rolledUp: ChangesetEntry = { path: parent.toString(), label: fields.labelAt(parent) };

        kept.push(rolledUp);

        return new Changeset(kept, true);
    }

    isEmpty(): boolean {
        return this.entries.length === 0;
    }
}
