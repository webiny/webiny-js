import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID } from "~/api/features/notifications/shared/constants.js";
import { ReviewNotificationHandler } from "../ReviewNotificationHandler/index.js";
import type { ReviewNotificationItem } from "../ReviewNotificationsTask/types.js";
import type { ReviewNotificationsTaskInput } from "../ReviewNotificationsTask/types.js";
import { ReviewNotificationTaskTrigger as Abstraction } from "./abstractions.js";

class ReviewNotificationTaskTriggerImpl implements Abstraction.Interface {
    public constructor(
        private handlers: ReviewNotificationHandler.Interface[],
        private taskService: TaskService.Interface,
        private logger: Logger.Interface
    ) {}

    public async trigger(params: Abstraction.Params): Promise<void> {
        const items = params.items.filter(item => this.hasNotifyingFact(item));
        if (items.length === 0) {
            return;
        }

        const input: ReviewNotificationsTaskInput = { items };
        try {
            const triggered = await this.taskService.trigger({
                definition: REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID,
                name: "Workflow review notifications",
                input
            });
            if (triggered.isFail()) {
                const reviewIds = items.map(item => item.review.id);
                this.logger.error(
                    { ...ErrorLogFields.from(triggered.error), reviewIds },
                    "Could not start the review notifications task."
                );
            }
        } catch (error) {
            const reviewIds = items.map(item => item.review.id);
            this.logger.error(
                { ...ErrorLogFields.from(error), reviewIds },
                "Could not start the review notifications task."
            );
        }
    }

    private hasNotifyingFact(item: ReviewNotificationItem): boolean {
        return item.facts.some(fact => this.handlers.some(handler => handler.canHandle(fact)));
    }
}

export const ReviewNotificationTaskTrigger = Abstraction.createImplementation({
    implementation: ReviewNotificationTaskTriggerImpl,
    dependencies: [[ReviewNotificationHandler, { multiple: true }], TaskService, Logger]
});
