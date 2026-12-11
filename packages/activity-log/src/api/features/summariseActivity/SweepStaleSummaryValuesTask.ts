import "@webiny/background-tasks/api/types.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ActivitySummarySweepStalledError } from "~/api/domain/ActivitySummarySweepStalledError.js";
import { FindStaleActivityRecordsUseCase } from "~/api/features/activityRecords/FindStaleActivityRecords/index.js";
import { SettleActivitySummaryUseCase } from "~/api/features/activityRecords/SettleActivitySummary/index.js";
import { ActivitySummaryConfig } from "./abstractions.js";

export const SWEEP_STALE_SUMMARY_VALUES_TASK_ID = "activityLogSweepStaleValues";

export interface ISweepStaleSummaryValuesInput {
    /** Carried across continuations, so the output reports the whole sweep. */
    clearedSoFar?: number;
    /**
     * Where the search had reached when the last run ran out of time. Opaque, minted by storage.
     * Carrying it lets a sweep of many records finish across runs instead of starting over.
     */
    scanFrom?: string | null;
}

export interface ISweepStaleSummaryValuesOutput {
    cleared: number;
}

type RunParams = TaskHandler.RunParams<
    ISweepStaleSummaryValuesInput,
    ISweepStaleSummaryValuesOutput
>;
type RunResult = TaskHandler.Result<ISweepStaleSummaryValuesInput, ISweepStaleSummaryValuesOutput>;

/** How many records one pass reads. Small, because clearing each is a write. */
const BATCH_SIZE = 50;

/**
 * Clears values left on records by summary jobs that never consumed them.
 *
 * The job's own cleanup doesn't run after a Lambda timeout, or for a task that is created and never
 * starts, and neither is exotic. This sweep is what actually bounds how long content values stay
 * on a record.
 *
 * Sweeping values out from under a running job is harmless: if the job already read them, it
 * writes its summary; if not, it finds nothing and completes. One lost summary, never a corrupt
 * record.
 *
 * The loop can't spin: each pass returns or moves the cursor strictly forward. A batch that
 * qualifies but can't be cleared is a stall, reported rather than read again until the timeout.
 */
class SweepStaleSummaryValuesTaskHandler implements TaskHandler.Interface<
    ISweepStaleSummaryValuesInput,
    ISweepStaleSummaryValuesOutput
> {
    constructor(
        private readonly findStale: FindStaleActivityRecordsUseCase.Interface,
        private readonly settleSummary: SettleActivitySummaryUseCase.Interface,
        private readonly config: ActivitySummaryConfig.Interface
    ) {}

    async run(params: RunParams): Promise<RunResult> {
        const { input, controller } = params;

        if (controller.runtime.isAborted()) {
            return controller.response.aborted();
        }

        let cleared = input.clearedSoFar ?? 0;
        let scanFrom = input.scanFrom ?? null;

        while (!controller.runtime.isCloseToTimeout()) {
            const threshold = new Date(Date.now() - this.config.sweepThresholdMs);
            const found = await this.findStale.execute({
                writtenBefore: threshold.toISOString(),
                limit: BATCH_SIZE,
                after: scanFrom
            });

            if (found.isFail()) {
                return controller.response.error(found.error);
            }

            const { records, cursor } = found.value;

            if (records.length > 0) {
                const clearedThisPass = await this.clear(records);

                if (clearedThisPass === 0) {
                    return controller.response.error(
                        new ActivitySummarySweepStalledError({ records: records.length })
                    );
                }

                cleared += clearedThisPass;
            }

            /*
             * Only the end of the data finishes a sweep. An empty batch doesn't: the search has a
             * bound of its own, and "nothing found this far in" is not "nothing left".
             */
            if (cursor === null) {
                return controller.response.done(`Cleared ${cleared} abandoned value bundle(s).`, {
                    cleared
                });
            }

            scanFrom = cursor;
        }

        // Out of time, not out of work: the next run resumes from the cursor.
        return controller.response.continue({ clearedSoFar: cleared, scanFrom });
    }

    /**
     * Clears one batch as `abandoned`, so a project whose jobs never run can be told apart from one
     * where nothing ever qualified for a summary.
     */
    private async clear(records: ActivityRecord[]): Promise<number> {
        let cleared = 0;

        for (const record of records) {
            const result = await this.settleSummary.execute({
                recordId: record.id,
                reason: "abandoned"
            });

            if (result.isOk()) {
                cleared++;
            }
        }

        return cleared;
    }
}

const SweepStaleSummaryValuesHandler = TaskHandler.createImplementation({
    implementation: SweepStaleSummaryValuesTaskHandler,
    dependencies: [
        FindStaleActivityRecordsUseCase,
        SettleActivitySummaryUseCase,
        ActivitySummaryConfig
    ]
});

class SweepStaleSummaryValuesTaskDefinition implements TaskDefinition.Interface {
    readonly id = SWEEP_STALE_SUMMARY_VALUES_TASK_ID;
    readonly title = "Activity log - clear abandoned summary values";
    readonly description =
        "Clears content values left on activity records by summary jobs that never ran.";
    readonly maxIterations = 120;
    readonly isPrivate = true;
    readonly databaseLogs = false;
    readonly selfCleanup: TaskDefinition.SelfCleanup = "always";
    readonly handler = SweepStaleSummaryValuesHandler;
}

export const SweepStaleSummaryValuesTask = TaskDefinition.createImplementation({
    implementation: SweepStaleSummaryValuesTaskDefinition,
    dependencies: []
});
