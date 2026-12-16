import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID } from "~/api/features/notifications/shared/constants.js";
import { REVIEW_NOTIFICATIONS_TASK_MAX_ITERATIONS } from "~/api/features/notifications/shared/constants.js";
import { ReviewNotificationsTaskHandler } from "./ReviewNotificationsTaskHandler.js";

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
