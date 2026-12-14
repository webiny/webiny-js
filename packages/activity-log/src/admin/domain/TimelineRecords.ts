import type { HiddenFields } from "./HiddenFields.js";
import type { TimelineRecord } from "./TimelineRecord.js";

/** The records the panel holds, newest first, across every page it has loaded. */
export class TimelineRecords {
    private constructor(readonly items: readonly TimelineRecord[]) {}

    static empty(): TimelineRecords {
        return new TimelineRecords([]);
    }

    static of(records: readonly TimelineRecord[]): TimelineRecords {
        return new TimelineRecords(records);
    }

    /** An older page after the ones held. */
    appended(page: readonly TimelineRecord[]): TimelineRecords {
        return new TimelineRecords([...this.items, ...page]);
    }

    /**
     * The newest page merged in front of what is held, keeping older pages a reader paged to.
     *
     * The log only grows and is read newest first, so everything on the newest page is at least as
     * new as what is held. Merging by id keeps the reader's pages instead of collapsing back to
     * one, and a record that changed (a summary arrived) takes the newer copy.
     */
    mergedWithNewest(page: readonly TimelineRecord[]): TimelineRecords {
        const seen = new Set(page.map(record => record.id));
        const older = this.items.filter(record => !seen.has(record.id));
        return new TimelineRecords([...page, ...older]);
    }

    /**
     * Whether `other` holds the same records in the same order and state. A poll that brought
     * nothing new reads equal, so the panel can keep what it holds instead of redrawing.
     */
    equals(other: TimelineRecords): boolean {
        if (other.items.length !== this.items.length) {
            return false;
        }

        return this.items.every((record, index) => record.sameAs(other.items[index]!));
    }

    newestId(): string | null {
        return this.items[0]?.id ?? null;
    }

    /** Whether anything on screen still expects a summary sentence. */
    isAwaitingSummary(): boolean {
        return this.items.some(record => record.isAwaitingSummary());
    }

    /** The records as a reader who may not see some fields reads them. */
    visibleTo(hidden: HiddenFields): TimelineRecord[] {
        if (hidden.isEmpty()) {
            return [...this.items];
        }

        const visible: TimelineRecord[] = [];

        for (const record of this.items) {
            const shown = record.withoutHiddenFields(hidden);

            if (shown) {
                visible.push(shown);
            }
        }

        return visible;
    }
}
