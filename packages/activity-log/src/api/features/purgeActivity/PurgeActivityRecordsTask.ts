import "@webiny/background-tasks/api/types.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ActivityRecordPurgeStalledError } from "~/api/domain/ActivityRecordPurgeStalledError.js";
import type { ActivityTargetType } from "~/api/domain/types.js";
import { DeleteActivityRecordsUseCase } from "~/api/features/activityRecords/DeleteActivityRecords/index.js";

export const PURGE_ACTIVITY_RECORDS_TASK_ID = "activityLogPurgeTargetRecords";

/**
 * How many targets one delete call clears. They share each read, so a bulk delete costs a read
 * per page of its records rather than one per entry; the bound keeps the filter a store builds
 * from them modest.
 */
const TARGETS_PER_CALL = 100;

export interface IPurgeActivityRecordsInput {
    targetType: ActivityTargetType;
    /** The targets still to clear, in order. A continuation carries only what is left. */
    targetIds: string[];
    /** Carried across continuations, so the output reports the whole job. */
    deletedSoFar?: number;
}

export interface IPurgeActivityRecordsOutput {
    deleted: number;
}

type RunParams = TaskHandler.RunParams<IPurgeActivityRecordsInput, IPurgeActivityRecordsOutput>;
type RunResult = TaskHandler.Result<IPurgeActivityRecordsInput, IPurgeActivityRecordsOutput>;

/**
 * Removes the records of permanently deleted entries, a bounded chunk at a time.
 *
 * Targets are cleared in batches, each batch in as few reads as the store can manage. The
 * loop cannot spin: every pass finishes a batch, removes something, or stops. A pass that
 * removes nothing while records remain is a stall, reported as an error rather than retried until
 * the task times out.
 */
class PurgeActivityRecordsTaskHandler implements TaskHandler.Interface<
    IPurgeActivityRecordsInput,
    IPurgeActivityRecordsOutput
> {
    constructor(private readonly deleteRecords: DeleteActivityRecordsUseCase.Interface) {}

    async run(params: RunParams): Promise<RunResult> {
        const { input, controller } = params;

        if (controller.runtime.isAborted()) {
            return controller.response.aborted();
        }

        const remaining = [...input.targetIds];
        let deleted = input.deletedSoFar ?? 0;

        while (remaining.length > 0) {
            if (controller.runtime.isCloseToTimeout()) {
                return controller.response.continue({
                    targetType: input.targetType,
                    targetIds: remaining,
                    deletedSoFar: deleted
                });
            }

            const batch = remaining.slice(0, TARGETS_PER_CALL);
            const result = await this.deleteRecords.execute({
                type: input.targetType,
                ids: batch
            });

            if (result.isFail()) {
                return controller.response.error(result.error);
            }

            deleted += result.value.deleted;

            if (result.value.finished) {
                remaining.splice(0, batch.length);
                continue;
            }

            if (result.value.deleted === 0) {
                return controller.response.error(
                    new ActivityRecordPurgeStalledError({
                        targetType: input.targetType,
                        targetIds: batch
                    })
                );
            }
        }

        return controller.response.done(
            `Removed ${deleted} activity record(s) for ${input.targetIds.length} target(s).`,
            { deleted }
        );
    }
}

const PurgeActivityRecordsHandler = TaskHandler.createImplementation({
    implementation: PurgeActivityRecordsTaskHandler,
    dependencies: [DeleteActivityRecordsUseCase]
});

/**
 * A background task rather than a loop inside the delete. Records are kept for as long as the
 * entry exists and accumulate with every save, so a long-lived entry can hold thousands, and
 * deleting them inline would put an unbounded loop inside a write that has already finished.
 */
class PurgeActivityRecordsTaskDefinition implements TaskDefinition.Interface {
    readonly id = PURGE_ACTIVITY_RECORDS_TASK_ID;
    readonly title = "Activity log - remove records of deleted entries";
    readonly description = "Deletes the activity records of permanently deleted entries.";
    readonly maxIterations = 120;
    readonly isPrivate = true;
    readonly databaseLogs = false;
    readonly selfCleanup: TaskDefinition.SelfCleanup = ["onSuccess", "onAbort"];
    readonly handler = PurgeActivityRecordsHandler;
}

export const PurgeActivityRecordsTask = TaskDefinition.createImplementation({
    implementation: PurgeActivityRecordsTaskDefinition,
    dependencies: []
});
