import { createAbstraction } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import type { DeterministicSummaryOptions } from "~/api/domain/DeterministicSummary.js";
import type { EntryTarget } from "~/api/domain/EntryTarget.js";
import type { SummaryPlan } from "~/api/domain/SummaryPlan.js";
import type { SummaryRouteRules } from "~/api/domain/SummaryRoute.js";
import type { ChangesetEntry } from "~/api/domain/types.js";

/**
 * Every number the summary path turns on, in one place.
 *
 * All first guesses. Real content will move them, which is why the reason each save was not
 * summarised by a model is recorded: the numbers can be judged against what actually happened.
 */
export interface IActivitySummaryConfig extends SummaryRouteRules, DeterministicSummaryOptions {
    /**
     * A `text` value at least this long is prose worth summarising; below it, the field name
     * already says everything.
     *
     * The failure modes are lopsided. A job that should have fired and didn't costs one sentence,
     * and the record still reads correctly. A job that fires needlessly costs a model call for a
     * sentence no better than the mechanical one, and short text fields dominate real models. AI
     * Power-Ups has no rate limiting to absorb that, so lowering this later is cheaper than raising it.
     */
    freeTextMinLength: number;
    /** How long a run stays open for further saves to join. */
    debounceWindowMs: number;
    /** How long a job waits before running, so a run has time to collect saves. */
    dispatchDelaySeconds: number;
    /**
     * How long a record may tell a reader that a summary is coming.
     *
     * The realistic wait is the dispatch delay plus one run, a minute or so. Past this the claim
     * stops; a job that takes longer still writes its summary. A row saying "summarising" forever,
     * because the job never ran, would be a bug report.
     */
    pendingGraceMs: number;
    /**
     * How old values must be before they count as abandoned.
     *
     * The worst a job can take is the dispatch delay plus one run of the background-task Lambda,
     * which times out at 900 seconds, and the job gets one run: about sixteen minutes. An hour is
     * about four times that. Sweeping a job's values while it runs only costs its summary: the job
     * finds nothing and completes.
     */
    sweepThresholdMs: number;
}

export const ActivitySummaryConfig = createAbstraction<IActivitySummaryConfig>(
    "ActivityLog/ActivitySummaryConfig"
);

export namespace ActivitySummaryConfig {
    export type Interface = IActivitySummaryConfig;
}

/**
 * Whether a summary model can be reached at all.
 *
 * Answering false is not an error. A project licensed for the activity log but without AI
 * Power-Ups, or without a provider configured, gets its saves described mechanically.
 */
export interface ISummaryModelAvailability {
    isAvailable(): Promise<boolean>;
}

export const SummaryModelAvailability = createAbstraction<ISummaryModelAvailability>(
    "ActivityLog/SummaryModelAvailability"
);

export namespace SummaryModelAvailability {
    export type Interface = ISummaryModelAvailability;
}

export interface ISummaryDispatcherPlanParams {
    model: CmsModel;
    target: EntryTarget;
    changeset: ChangesetEntry[];
    /** The entry's values before the save, when the event carries them. */
    before: Record<string, unknown> | undefined;
    after: Record<string, unknown>;
}

/**
 * Decides how a save is summarised, and carries that decision out once the record is stored.
 *
 * `plan` runs before the record is written, because a summary's values must land in the same write
 * as the record. `follow` runs after it, because a job can only be handed a record that exists.
 *
 * Both run inside an entry save. Neither may fail the save: the recorder contains them, and a
 * failure costs the save its summary, never its record.
 */
export interface ISummaryDispatcher {
    plan(params: ISummaryDispatcherPlanParams): Promise<SummaryPlan>;
    follow(plan: SummaryPlan, record: ActivityRecord): Promise<void>;
}

export const SummaryDispatcher = createAbstraction<ISummaryDispatcher>(
    "ActivityLog/SummaryDispatcher"
);

export namespace SummaryDispatcher {
    export type Interface = ISummaryDispatcher;
    export type PlanParams = ISummaryDispatcherPlanParams;
}
