import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import {
    REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID,
    REVIEW_NOTIFICATIONS_TASK_MAX_ITERATIONS
} from "~/api/features/notifications/shared/constants.js";
import { ReviewNotificationsTaskHandler } from "./ReviewNotificationsTaskHandler.js";

// The private task that delivers the notifications of the saved reviews. `isPrivate` keeps it out
// of the task list and refuses `triggerTask`, but not the record: while the task lives,
// `getTask` and `listTasks` return its input, the review snapshot (title, steps, comments, the
// previous owner), to anyone with read access to background tasks. The task deletes its record
// when it ends; after a crash, a timeout or a throttled Lambda the record can stay behind. No
// `selfCleanup`: it lists child tasks and logs by parent, which scans every task of the tenant.
class ReviewNotificationsTaskDefinitionImpl implements TaskDefinition.Interface {
    public readonly id = REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID;
    public readonly title = "Workflow review notifications";
    public readonly description = "Sends the notifications of saved workflow reviews.";
    public readonly isPrivate = true;
    public readonly maxIterations = REVIEW_NOTIFICATIONS_TASK_MAX_ITERATIONS;
    public readonly databaseLogs = false;

    public readonly handler: TaskDefinition.Interface["handler"] = ReviewNotificationsTaskHandler;
}

export const ReviewNotificationsTaskDefinition = TaskDefinition.createImplementation({
    implementation: ReviewNotificationsTaskDefinitionImpl,
    dependencies: []
});
