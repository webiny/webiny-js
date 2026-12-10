import type { ActivityActorDto } from "./types.js";
import type { ActivityRecordDto } from "./types.js";
import type { ActivitySubject } from "./types.js";
import type { ActivitySummaryState } from "./types.js";
import type { ActivityTarget } from "./types.js";
import type { ChangesetEntry } from "./types.js";
import type { SummaryKind } from "./types.js";

export interface SummaryPendingOptions {
    /**
     * How long a record may claim a summary is coming. Omitted, the claim never expires, which is
     * what a save deciding whether there is a run to join wants.
     */
    graceMs?: number;
    /** Milliseconds since the epoch; defaults to now. */
    now?: number;
}

/**
 * One entry in an entry's activity log: who did what to which fields, and when.
 *
 * Capture never revisits a record. A summary arriving later is the one addition, and it never
 * changes what the record says about the change.
 */
export class ActivityRecord {
    private constructor(private readonly dto: ActivityRecordDto) {}

    static fromStored(dto: ActivityRecordDto): ActivityRecord {
        return new ActivityRecord(dto);
    }

    get id(): string {
        return this.dto.id;
    }

    get target(): ActivityTarget {
        return { type: this.dto.targetType, id: this.dto.targetId };
    }

    get revision(): string {
        return this.dto.revision;
    }

    get timestamp(): string {
        return this.dto.timestamp;
    }

    get actor(): ActivityActorDto {
        return this.dto.actor;
    }

    get action(): string {
        return this.dto.action;
    }

    get source(): string {
        return this.dto.source;
    }

    get correlationId(): string {
        return this.dto.correlationId;
    }

    get changeset(): ChangesetEntry[] {
        return this.dto.changeset;
    }

    get truncated(): boolean {
        return this.dto.truncated;
    }

    get subject(): ActivitySubject | undefined {
        return this.dto.subject;
    }

    get hasNote(): boolean {
        return this.dto.hasNote === true;
    }

    get summary(): string | undefined {
        return this.dto.summary;
    }

    get summaryKind(): SummaryKind | undefined {
        return this.dto.summaryKind;
    }

    /** The run this record belongs to: the one it joined, or its own. */
    get summaryRunId(): string {
        return this.dto.summaryRunId ?? this.dto.id;
    }

    get summaryState(): ActivitySummaryState | undefined {
        return this.dto.summaryState;
    }

    /**
     * Whether the record is still waiting for its summary job: it carries values, and has neither a
     * summary nor a reason for not having one.
     *
     * Derived rather than stored, so it cannot disagree with the fields it is derived from. With a
     * grace period it also expires: a job can fail to run at all, and a record must not claim a
     * summary is coming forever. Values without a timestamp cannot be aged, so they count as expired.
     */
    isSummaryPending(options: SummaryPendingOptions = {}): boolean {
        const state = this.dto.summaryState;
        const hasValues = (state?.values?.length ?? 0) > 0;
        const waiting = hasValues && !this.dto.summary && !state?.reason;

        if (!waiting || options.graceMs === undefined) {
            return waiting;
        }

        if (!state?.valuesWrittenOn) {
            return false;
        }

        const now = options.now ?? Date.now();
        const age = now - new Date(state.valuesWrittenOn).getTime();

        return Number.isFinite(age) && age <= options.graceMs;
    }

    /**
     * Whether the record still carries content values written before `instant`: what the sweep
     * clears when a summary job never ran. Values without a timestamp cannot be aged, so they are
     * never swept by age.
     */
    holdsValuesWrittenBefore(instant: string): boolean {
        const state = this.dto.summaryState;
        const hasValues = (state?.values?.length ?? 0) > 0;
        const writtenOn = state?.valuesWrittenOn;

        if (!hasValues || !writtenOn) {
            return false;
        }

        return writtenOn < instant;
    }

    toDto(): ActivityRecordDto {
        return this.dto;
    }
}
