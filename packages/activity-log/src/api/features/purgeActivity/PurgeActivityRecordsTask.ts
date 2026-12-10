import "@webiny/background-tasks/api/types.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ActivityRecordPurgeStalledError } from "~/api/domain/ActivityRecordPurgeStalledError.js";
import type { ActivityTarget } from "~/api/domain/types.js";
import type { ActivityTargetType } from "~/api/domain/types.js";
import { ActivityRecordsRepository } from "~/api/features/activityRecords/index.js";

export const PURGE_ACTIVITY_RECORDS_TASK_ID = "activityLogPurgeTargetRecords";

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
 * The loop cannot spin: every pass finishes a target, removes something, or stops. A pass that
 * removes nothing while records remain is a stall, reported as an error rather than retried until
 * the task times out.
 */
class PurgeActivityRecordsTaskHandler implements TaskHandler.Interface<
    IPurgeActivityRecordsInput,
    IPurgeActivityRecordsOutput
> {
    constructor(private readonly repository: ActivityRecordsRepository.Interface) {}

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

            const target: ActivityTarget = { type: input.targetType, id: remaining[0]! };
            const result = await this.repository.deleteAllForTarget(target);

            if (result.isFail()) {
                return controller.response.error(result.error);
            }

            deleted += result.value.deleted;

            if (result.value.finished) {
                remaining.shift();
                continue;
            }

            if (result.value.deleted === 0) {
                return controller.response.error(new ActivityRecordPurgeStalledError(target));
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
    dependencies: [ActivityRecordsRepository]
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
