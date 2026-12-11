import { ActivityActor } from "./ActivityActor.js";
import type { ActivityActorDto } from "./types.js";
import type { ActivityRecordDto } from "./types.js";
import type { ActivitySubject } from "./types.js";
import type { ActivitySummaryState } from "./types.js";
import type { ActivityTarget } from "./types.js";
import type { ChangesetEntry } from "./types.js";
import type { PreviousSaveDisposition } from "./types.js";
import type { SummaryKind } from "./types.js";

export interface PreviousSaveOptions {
    /** Milliseconds since the epoch. */
    now: number;
    /** How long a run stays open for further saves to join. */
    debounceWindowMs: number;
    /** How old values must be before they count as abandoned. */
    sweepThresholdMs: number;
}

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

    /**
     * What a new save by the same person to the same revision does with this record, its newest
     * one: join its run, clear its abandoned values, or leave it alone.
     *
     * Inside the debounce window the job can't have run yet, so the save joins the run. Past the
     * sweep threshold the job has had several times its worst realistic life, so its values are
     * abandoned. Between the two is a job plausibly still running, and clearing it would race the
     * job for its own values; the scheduled sweep picks it up later at no risk.
     *
     * A timestamp that can't be read is left alone: guessing wrong destroys values a running job
     * still needs. One from the future (clock skew) is inside the window.
     */
    asPreviousSave(options: PreviousSaveOptions): PreviousSaveDisposition {
        const writtenOn = this.dto.summaryState?.valuesWrittenOn;

        if (!this.isSummaryPending() || !writtenOn) {
            return "ignore";
        }

        const age = options.now - new Date(writtenOn).getTime();

        if (!Number.isFinite(age)) {
            return "ignore";
        }

        if (age <= options.debounceWindowMs) {
            return "run";
        }

        if (age >= options.sweepThresholdMs) {
            return "reclaim";
        }

        return "ignore";
    }

    /**
     * The record as a reader without `activityLog.actor` sees it: everything but who did it.
     *
     * The record itself stays. Hiding it would leave a gap in the timeline, and a reader would
     * conclude nothing happened then. A redacted record says something true: this changed, then,
     * in these fields, by someone.
     */
    withRedactedActor(): ActivityRecord {
        const actor = ActivityActor.redacted();

        return new ActivityRecord({ ...this.dto, actor: actor.toDto() });
    }

    /**
     * The record with its summary withheld, and every sign that one was coming.
     *
     * The summary state goes too: left in place, a record could still report a summary as pending,
     * and a row saying a sentence is on its way that never arrives gives the withholding away. The
     * record then reads like the many records that never had a summary.
     */
    withoutSummary(): ActivityRecord {
        const { summary: _summary, summaryKind: _kind, summaryState: _state, ...rest } = this.dto;

        return new ActivityRecord(rest);
    }

    toDto(): ActivityRecordDto {
        return this.dto;
    }
}
