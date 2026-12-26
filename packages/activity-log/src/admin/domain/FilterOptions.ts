import { RevisionId } from "./RevisionId.js";
import type { RevisionStatuses } from "./RevisionStatuses.js";
import type { TimelineRecord } from "./TimelineRecord.js";

/** One offered person. Machines are offered beside people, and marked as machines. */
export interface ActorOption {
    id: string;
    displayName: string;
    isMachine: boolean;
    rows: number;
}

/** One offered revision. */
export interface RevisionOption {
    revision: string;
    label: string;
    /** Null where the form doesn't know it. */
    status: string | null;
    /** How many records the revision holds, so a reader can see where the history is. */
    rows: number;
}

/**
 * What the two filter menus offer, from the loaded records.
 *
 * A real limitation: a person who appears only on a page not yet loaded isn't offered. Listing
 * every actor would be a second query against a store whose read cost is already the feature's
 * weak point.
 */
export class FilterOptions {
    private constructor(
        /** Most active first, alphabetical within a tie. */
        readonly actors: readonly ActorOption[],
        /** Newest version first. */
        readonly revisions: readonly RevisionOption[]
    ) {}

    static from(records: readonly TimelineRecord[], statuses: RevisionStatuses): FilterOptions {
        const actors = FilterOptions.actorsOf(records);
        const revisions = FilterOptions.revisionsOf(records, statuses);
        return new FilterOptions(actors, revisions);
    }

    /**
     * A redacted actor isn't offered as a blank option: a reader without actor identity can't
     * filter by person, and the API refuses it.
     */
    private static actorsOf(records: readonly TimelineRecord[]): ActorOption[] {
        const byId = new Map<string, ActorOption>();

        for (const record of records) {
            if (record.isActorRedacted()) {
                continue;
            }

            const existing = byId.get(record.actor.id);

            if (existing) {
                existing.rows += 1;
                continue;
            }

            byId.set(record.actor.id, {
                id: record.actor.id,
                displayName: record.actor.displayName ?? "",
                // Anything but a signed-in person wrote through a key, a job or a review step, and
                // the reader's question is whether a person did it.
                isMachine: record.actor.type !== "admin",
                rows: 1
            });
        }

        const actors = [...byId.values()];
        return actors.sort((a, b) => b.rows - a.rows || a.displayName.localeCompare(b.displayName));
    }

    /**
     * Newest first by version, not by when a record arrived: the first record touching v3 can
     * easily post-date the first touching v4.
     */
    private static revisionsOf(
        records: readonly TimelineRecord[],
        statuses: RevisionStatuses
    ): RevisionOption[] {
        const byRevision = new Map<string, RevisionOption>();

        for (const record of records) {
            const existing = byRevision.get(record.revision);

            if (existing) {
                existing.rows += 1;
                continue;
            }

            byRevision.set(record.revision, {
                revision: record.revision,
                label: RevisionId.from(record.revision).label(),
                status: statuses.statusOf(record.revision),
                rows: 1
            });
        }

        const revisions = [...byRevision.values()];
        return revisions.sort((a, b) => {
            const left = RevisionId.from(a.revision);
            const right = RevisionId.from(b.revision);
            return left.compareNewestFirst(right);
        });
    }
}
