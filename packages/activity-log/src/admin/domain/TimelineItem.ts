import type { TimelineChangeDto } from "./TimelineRecordDto.js";
import type { TimelineRecord } from "./TimelineRecord.js";

export interface CollapseOptions {
    /**
     * Records further apart than this aren't merged even when otherwise alike: a save now and a
     * save tomorrow are not one session. Defaults to an hour.
     */
    maxGapMs?: number;
}

/**
 * One row on the timeline: a single record, or a run of consecutive saves merged into one.
 *
 * Only saves collapse. A run of saves by one person is one editing session to a reader, and eleven
 * rows for it bury everything else. Collapsing anything else loses information: two publishes in a
 * row are two publishes, and a publish followed by an unpublish is a story.
 */
export class TimelineItem {
    private static readonly COLLAPSIBLE_ACTIONS: ReadonlySet<string> = new Set(["entry.update"]);
    private static readonly DEFAULT_MAX_GAP_MS = 60 * 60 * 1000;

    private constructor(
        /** Every record the row stands for, newest first. */
        readonly records: readonly TimelineRecord[],
        /** The union of the records' changed paths, without duplicates, newest label kept. */
        readonly changeset: readonly TimelineChangeDto[],
        /** True when any record's changeset was truncated. */
        readonly truncated: boolean
    ) {}

    /** Merges consecutive same-actor saves into rows. Expects records newest first. */
    static collapse(
        records: readonly TimelineRecord[],
        options: CollapseOptions = {}
    ): TimelineItem[] {
        const maxGapMs = options.maxGapMs ?? TimelineItem.DEFAULT_MAX_GAP_MS;
        const items: TimelineItem[] = [];

        for (const record of records) {
            const open = items.at(-1);

            if (open && open.canAbsorb(record, maxGapMs)) {
                items[items.length - 1] = open.absorb(record);
                continue;
            }

            const changeset = TimelineItem.withoutDuplicates(record.changeset);
            items.push(new TimelineItem([record], changeset, record.truncated));
        }

        return items;
    }

    /** The newest record, which the row is ordered and described by. */
    get latest(): TimelineRecord {
        return this.records[0]!;
    }

    /** The oldest record's time; the latest's when nothing was merged. */
    get earliestTimestamp(): string {
        return this.records[this.records.length - 1]!.timestamp;
    }

    /** How many records the row stands for. */
    get occurrences(): number {
        return this.records.length;
    }

    spansTime(): boolean {
        return this.earliestTimestamp !== this.latest.timestamp;
    }

    private canAbsorb(record: TimelineRecord, maxGapMs: number): boolean {
        const previous = this.records[this.records.length - 1]!;

        if (!TimelineItem.COLLAPSIBLE_ACTIONS.has(record.action)) {
            return false;
        }
        if (record.action !== previous.action) {
            return false;
        }

        // Two redacted records would be asserted to be one person, which is exactly what the
        // reader may not know.
        if (record.isActorRedacted() || previous.isActorRedacted()) {
            return false;
        }
        if (record.actor.id !== previous.actor.id) {
            return false;
        }

        // The revision is what a reader orients by, and grouping is by revision anyway.
        if (record.revision !== previous.revision) {
            return false;
        }

        const newerMs = Date.parse(previous.timestamp);
        const olderMs = Date.parse(record.timestamp);

        // An unparseable timestamp is no evidence that two records belong together.
        if (Number.isNaN(newerMs) || Number.isNaN(olderMs)) {
            return false;
        }

        return newerMs - olderMs <= maxGapMs;
    }

    private absorb(record: TimelineRecord): TimelineItem {
        const records = [...this.records, record];
        // The newest label comes first and wins: it is the closest to how the model reads now.
        const merged = [...this.changeset, ...record.changeset];
        const changeset = TimelineItem.withoutDuplicates(merged);
        const truncated = this.truncated || record.truncated;

        return new TimelineItem(records, changeset, truncated);
    }

    private static withoutDuplicates(changes: readonly TimelineChangeDto[]): TimelineChangeDto[] {
        const seen = new Set<string>();
        const unique: TimelineChangeDto[] = [];

        for (const change of changes) {
            const key = `${change.path}::${change.operation ?? ""}`;

            if (seen.has(key)) {
                continue;
            }

            seen.add(key);
            unique.push(change);
        }

        return unique;
    }
}
