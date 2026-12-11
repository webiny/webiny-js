import type { TimelineRecord } from "./TimelineRecord.js";

/**
 * Whether there is anything to show, and why not when there isn't. Three different statements:
 *
 * - `empty-filtered`: records exist and the filters excluded all of them. Clearing a filter helps.
 * - `empty-unrecorded`: no records at all, usually an entry last changed before recording began.
 *   "Nothing has happened yet" would be untrue, and "no activity" reads as data loss.
 * - `populated`: there is something to show.
 */
export type TimelineStatus = "empty-filtered" | "empty-unrecorded" | "populated";

/**
 * Whether the timeline covers the entry's whole life, and from when if not.
 *
 * Decided by the presence of an `entry.create` record, not by comparing dates: an entry created
 * before recording began has no create record, and everything before its earliest record is
 * unknown.
 */
export type TimelineCoverage = { kind: "complete" } | { kind: "partial"; recordedFrom: string };

export interface TimelineStateParams {
    records: readonly TimelineRecord[];
    /** True when a revision or actor filter narrows the result. */
    filtersActive: boolean;
    /** True while more pages remain, so coverage can't be judged yet. */
    hasMore?: boolean;
}

export class TimelineState {
    private constructor(
        readonly status: TimelineStatus,
        readonly coverage: TimelineCoverage
    ) {}

    static derive(params: TimelineStateParams): TimelineState {
        const { records, filtersActive } = params;
        const hasMore = params.hasMore ?? false;

        if (records.length === 0) {
            const status = TimelineState.emptyStatus(filtersActive);
            // Nothing is shown, so there is no boundary to draw.
            return new TimelineState(status, { kind: "complete" });
        }

        // A filtered or partly loaded timeline is no evidence about coverage: the create record
        // may be filtered out, or on a later page.
        if (filtersActive || hasMore) {
            return new TimelineState("populated", { kind: "complete" });
        }

        if (records.some(record => record.isCreation())) {
            return new TimelineState("populated", { kind: "complete" });
        }

        let recordedFrom = records[0]!.timestamp;

        for (const record of records) {
            if (record.timestamp < recordedFrom) {
                recordedFrom = record.timestamp;
            }
        }

        return new TimelineState("populated", { kind: "partial", recordedFrom });
    }

    private static emptyStatus(filtersActive: boolean): TimelineStatus {
        if (filtersActive) {
            return "empty-filtered";
        }

        return "empty-unrecorded";
    }
}
