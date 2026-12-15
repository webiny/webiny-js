import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationMessages } from "~/api/domain/notifications/NotificationMessages.js";
import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/abstractions.js";

/**
 * Tells the requester their review was rejected, by whom and why (R181, R183, D107). An AI or
 * automation actor carries the requester's id (D58) and never drops the requester (R184).
 * Catches everything (R182, R87).
 */
class ReviewStepRejectedNotificationsImpl implements ReviewNotificationHandler.Interface {
    public constructor(
        private notifier: ReviewNotifierService.Interface,
        private logger: Logger.Interface
    ) {}

    public canHandle(fact: ReviewFact): boolean {
        return fact.type === "stepRejected";
    }

    public async handle({ review, fact }: ReviewNotificationHandler.Params): Promise<void> {
        if (fact.type !== "stepRejected") {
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

            const recipients = ReviewActor.from(fact.actor).withoutSelf([
                { id: review.createdBy.id, displayName: review.createdBy.displayName }
            ]);
            if (recipients.length === 0) {
                return;
            }
            await this.notifier.notify({
                review,
                stepId: step.id,
                event: "rejected",
                deliveries: [
                    {
                        recipients,
                        message: NotificationMessages.rejected({
                            contentTitle: review.title,
                            stepTitle: step.title,
                            decider: ReviewActor.from(fact.actor).nameIn(step.title),
                            comment: fact.comment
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

export const ReviewStepRejectedNotifications = ReviewNotificationHandler.createImplementation({
    implementation: ReviewStepRejectedNotificationsImpl,
    dependencies: [ReviewNotifierService, Logger]
});
