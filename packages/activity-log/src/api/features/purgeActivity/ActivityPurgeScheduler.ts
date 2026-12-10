import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import type { EntryTarget } from "~/api/domain/EntryTarget.js";
import { PURGE_ACTIVITY_RECORDS_TASK_ID } from "./PurgeActivityRecordsTask.js";
import type { IPurgeActivityRecordsInput } from "./PurgeActivityRecordsTask.js";
import { ActivityPurgeScheduler as Abstraction } from "./abstractions.js";

/**
 * Starts one purge task for the targets one delete removed.
 *
 * `TaskService` is optional because background tasks may not be registered. A required dependency
 * would throw while the CMS resolves the delete event's handlers, inside the delete and before any
 * guard here could run.
 */
class ActivityPurgeSchedulerImpl implements Abstraction.Interface {
    constructor(
        private readonly logger: Logger.Interface,
        private readonly taskService?: TaskService.Interface
    ) {}

    async schedule(targets: EntryTarget[]): Promise<void> {
        if (targets.length === 0) {
            return;
        }

        const targetIds = targets.map(target => target.id);

        if (!this.taskService) {
            this.report(targetIds, "background tasks are not registered");
            return;
        }

        try {
            const result = await this.taskService.trigger<IPurgeActivityRecordsInput>({
                definition: PURGE_ACTIVITY_RECORDS_TASK_ID,
                name: `Activity log cleanup for ${targetIds.length} deleted entry(s)`,
                input: { targetType: "cms-entry", targetIds }
            });

            if (result.isFail()) {
                this.report(targetIds, result.error);
            }
        } catch (error) {
            this.report(targetIds, error);
        }
    }

    private report(targetIds: string[], error: unknown): void {
        this.logger.error(
            { error, targetIds },
            "[activity-log] Failed to schedule the removal of deleted entries' activity records. " +
                "Their records may be orphaned. The deletion itself succeeded."
        );
    }
}

export const ActivityPurgeScheduler = Abstraction.createImplementation({
    implementation: ActivityPurgeSchedulerImpl,
    dependencies: [Logger, [TaskService, { optional: true }]]
});
