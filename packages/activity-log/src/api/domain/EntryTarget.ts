import { parseIdentifier } from "@webiny/utils";
import type { ActivityTarget } from "./types.js";
import type { ActivityTargetType } from "./types.js";

/** The identifiers of an entry revision, as a CMS event carries them. */
export interface EntryIdentifiers {
    /** The revision id, with its `#0001` suffix. */
    id: string;
    /** The entry id without a revision suffix. Some payloads leave it out. */
    entryId?: string;
}

/**
 * The entry an activity is about, and the revision it landed on.
 *
 * A timeline follows the entry across revisions, so records are keyed by the entry id without its
 * revision suffix, while each record still names the revision it changed.
 */
export class EntryTarget {
    static readonly TYPE: ActivityTargetType = "cms-entry";

    private constructor(
        readonly id: string,
        readonly revision: string
    ) {}

    static of(entry: EntryIdentifiers): EntryTarget {
        if (entry.entryId) {
            return new EntryTarget(entry.entryId, entry.id);
        }

        const { id } = parseIdentifier(entry.id);
        return new EntryTarget(id, entry.id);
    }

    /** A target as a caller names it, or `null` when its type has no timelines. */
    static parseTarget(type: string, id: string): ActivityTarget | null {
        if (type !== EntryTarget.TYPE) {
            return null;
        }
        return { type: EntryTarget.TYPE, id };
    }

    toTarget(): ActivityTarget {
        return { type: EntryTarget.TYPE, id: this.id };
    }
}
