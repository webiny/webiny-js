import { ActorDescription } from "./ActorDescription.js";
import { DateRange } from "./DateRange.js";
import { NameList } from "./NameList.js";
import { RevisionId } from "./RevisionId.js";
import { TimelineItem } from "./TimelineItem.js";
import type { CollapseOptions } from "./TimelineItem.js";
import type { TimelineRecord } from "./TimelineRecord.js";

/**
 * One revision and the rows of activity on it.
 *
 * Revision is what a reader orients by: one revision holds many saves by several people over days,
 * and grouping is what makes that legible instead of a flat wall of saves.
 */
export class TimelineGroup {
    private constructor(
        readonly revision: RevisionId,
        readonly items: readonly TimelineItem[],
        /** The newest activity in the group, which groups are ordered by. */
        readonly latestTimestamp: string,
        readonly earliestTimestamp: string
    ) {}

    /**
     * Groups records under the revision they happened on, the group with the newest activity first.
     *
     * By newest activity, not version: a review transition can land on an older revision after
     * work has started on a newer one, and ordering by version would put stale activity on top.
     */
    static byRevision(
        records: readonly TimelineRecord[],
        options: CollapseOptions = {}
    ): TimelineGroup[] {
        const byRevision = new Map<string, TimelineRecord[]>();

        for (const record of records) {
            const bucket = byRevision.get(record.revision);

            if (bucket) {
                bucket.push(record);
                continue;
            }

            byRevision.set(record.revision, [record]);
        }

        const groups: TimelineGroup[] = [];

        for (const [revision, bucket] of byRevision) {
            const ordered = [...bucket].sort((a, b) =>
                TimelineGroup.newestFirst(a.timestamp, b.timestamp)
            );
            const revisionId = RevisionId.from(revision);
            const items = TimelineItem.collapse(ordered, options);
            const latest = ordered[0]!.timestamp;
            const earliest = ordered[ordered.length - 1]!.timestamp;

            groups.push(new TimelineGroup(revisionId, items, latest, earliest));
        }

        return groups.sort((a, b) =>
            TimelineGroup.newestFirst(a.latestTimestamp, b.latestTimestamp)
        );
    }

    /** How many records the group holds, collapsed rows counted in full. */
    saveCount(): number {
        let count = 0;

        for (const item of this.items) {
            count += item.occurrences;
        }

        return count;
    }

    /** "Revision 4", or the raw revision id when it has no version. */
    label(): string {
        return this.revision.label();
    }

    /** "9 saves · 1–2 Sep": how much happened, and when. */
    meta(): string {
        const saveCount = this.saveCount();
        const range = DateRange.between(this.earliestTimestamp, this.latestTimestamp).toString();
        let counted = `${saveCount} saves`;
        if (saveCount === 1) {
            counted = "1 save";
        }

        if (range === "") {
            return counted;
        }

        return `${counted} · ${range}`;
    }

    /** Who was involved, as one phrase: "Nina Kovač, Marko Ilić and Content assistant". */
    who(): string {
        const names: string[] = [];

        for (const item of this.items) {
            for (const record of item.records) {
                const { name } = ActorDescription.of({
                    actor: record.actor,
                    source: record.source
                });

                if (!names.includes(name)) {
                    names.push(name);
                }
            }
        }

        return NameList.of(names).toString();
    }

    private static newestFirst(a: string, b: string): number {
        if (a < b) {
            return 1;
        }
        if (a > b) {
            return -1;
        }
        return 0;
    }
}
