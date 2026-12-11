import type { SettledSummary } from "./DeterministicSummary.js";
import type { SummaryValues } from "./SummaryValues.js";
import type { ActivityRecordInput } from "./types.js";
import type { ActivitySummaryState } from "./types.js";
import type { SummarySkipReason } from "./types.js";

/** A pending run a save joins: the run's record, and its bundle with this save's values merged. */
export interface SummaryRunExtension {
    recordId: string;
    values: SummaryValues;
}

interface SummaryPlanDto {
    state?: ActivitySummaryState;
    summary?: SettledSummary;
    runId?: string;
    extension?: SummaryRunExtension;
    dispatches?: boolean;
    reclaimRecordId?: string;
}

/**
 * What a save's summary will be, decided before its record is written.
 *
 * Decided first because the values have to land in the same write as the record, and a job can only
 * be handed the record's id once it exists. So a plan has two halves: what goes on the record
 * (`appliedTo`), and what happens once it is stored (`extension`, `dispatches`, `reclaimRecordId`).
 */
export class SummaryPlan {
    private constructor(private readonly dto: SummaryPlanDto) {}

    /** Nothing on the record and nothing to follow: planning failed, so the save gets no summary. */
    static none(): SummaryPlan {
        return new SummaryPlan({});
    }

    /** No summary, and why. */
    static skipped(reason: SummarySkipReason | undefined): SummaryPlan {
        return new SummaryPlan({ state: SummaryPlan.stateFor(reason) });
    }

    /**
     * A sentence rendered from the values inside the write, or only its reason when there was
     * nothing to say. No values are stored and nothing is dispatched.
     */
    static described(summary: SettledSummary): SummaryPlan {
        return new SummaryPlan({ state: SummaryPlan.stateFor(summary.reason), summary });
    }

    /**
     * The save joins a run whose job is still pending. It carries no values of its own: one bundle
     * per run, since a second copy would be content no job points at.
     */
    static joining(extension: SummaryRunExtension): SummaryPlan {
        return new SummaryPlan({
            state: { reason: "covered-by-run" },
            runId: extension.recordId,
            extension
        });
    }

    /**
     * The save opens a run: its values go on the record and a job is dispatched for it.
     *
     * @param reclaimRecordId A previous record whose values outlived any job that could consume
     * them, cleared alongside this save.
     */
    static dispatching(
        values: SummaryValues,
        writtenOn: string,
        reclaimRecordId?: string
    ): SummaryPlan {
        return new SummaryPlan({
            state: { values: values.entries, valuesWrittenOn: writtenOn },
            dispatches: true,
            reclaimRecordId
        });
    }

    get extension(): SummaryRunExtension | undefined {
        return this.dto.extension;
    }

    get dispatches(): boolean {
        return this.dto.dispatches === true;
    }

    get reclaimRecordId(): string | undefined {
        return this.dto.reclaimRecordId;
    }

    /** The record to write, carrying this plan's summary, state and run. */
    appliedTo(input: ActivityRecordInput): ActivityRecordInput {
        const applied: ActivityRecordInput = { ...input };

        if (this.dto.state) {
            applied.summaryState = this.dto.state;
        }
        if (this.dto.summary?.summary) {
            applied.summary = this.dto.summary.summary;
            applied.summaryKind = this.dto.summary.kind;
        }
        if (this.dto.runId) {
            applied.summaryRunId = this.dto.runId;
        }

        return applied;
    }

    /** A route without a reason is one a model writes, so its state carries none. */
    private static stateFor(reason: SummarySkipReason | undefined): ActivitySummaryState {
        const state: ActivitySummaryState = {};

        if (reason) {
            state.reason = reason;
        }

        return state;
    }
}
