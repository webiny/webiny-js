import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationMessages } from "~/api/domain/notifications/NotificationMessages.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/abstractions.js";

/**
 * Tells the requester a step failed (R181, R183). The actor is never dropped (R184): the actor of
 * a failure can be the requester as a user (R140), who must still hear about it. The message
 * holds `fact.reason` only, a fixed text (R146 mirror). Catches everything (R182, R87).
 */
class ReviewStepFailedNotificationsImpl implements ReviewNotificationHandler.Interface {
    public constructor(
        private notifier: ReviewNotifierService.Interface,
        private logger: Logger.Interface
    ) {}

    public canHandle(fact: ReviewFact): boolean {
        return fact.type === "stepFailed";
    }

    public async handle({ review, fact }: ReviewNotificationHandler.Params): Promise<void> {
        if (fact.type !== "stepFailed") {
            return;
        }
        try {
            const step = review.steps.find(item => item.id === fact.change.stepId);
            if (!step) {
                this.logger.error(
                    { reviewId: review.id, stepId: fact.change.stepId },
                    "Could not find the step for a workflow notification."
                );
                return;
            }

            await this.notifier.notify({
                review,
                stepId: step.id,
                event: "failed",
                deliveries: [
                    {
                        recipients: [
                            { id: review.createdBy.id, displayName: review.createdBy.displayName }
                        ],
                        message: NotificationMessages.failed({
                            contentTitle: review.title,
                            stepTitle: step.title,
                            reason: fact.reason
                        })
                    }
                ]
            });
        } catch (error) {
            this.logger.error(
                { ...ErrorLogFields.from(error), reviewId: review.id, event: fact.type },
                "A workflow notification handler failed."
            );
        }
    }
}

export const ReviewStepFailedNotifications = ReviewNotificationHandler.createImplementation({
    implementation: ReviewStepFailedNotificationsImpl,
    dependencies: [ReviewNotifierService, Logger]
});
