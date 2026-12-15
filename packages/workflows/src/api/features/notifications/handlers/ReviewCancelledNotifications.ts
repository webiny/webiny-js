import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationMessages } from "~/api/domain/notifications/NotificationMessages.js";
import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/abstractions.js";

/**
 * Tells the user who owned the current step that the review was cancelled (R181, R183). A pool
 * step (`awaiting`) has no owner, an AI or automation owner is never told, and the cancel does not
 * clear `step.owner`, so the owner is read from the step, never from `review.currentOwnerId`.
 * Catches everything (R182, R87).
 */
class ReviewCancelledNotificationsImpl implements ReviewNotificationHandler.Interface {
    public constructor(
        private notifier: ReviewNotifierService.Interface,
        private logger: Logger.Interface
    ) {}

    public canHandle(fact: ReviewFact): boolean {
        return fact.type === "cancelled";
    }

    public async handle({ review, fact }: ReviewNotificationHandler.Params): Promise<void> {
        if (fact.type !== "cancelled") {
            return;
        }
        try {
            if (fact.stepId === null || fact.stepState !== "inReview") {
                return;
            }

            const step = review.steps.find(item => item.id === fact.stepId);
            if (!step) {
                this.logger.error(
                    { reviewId: review.id, stepId: fact.stepId },
                    "Could not find the step for a workflow notification."
                );
                return;
            }
            if (!step.owner || step.owner.type !== "user") {
                return;
            }

            const recipients = ReviewActor.from(fact.actor).withoutSelf([
                { id: step.owner.id, displayName: step.owner.displayName }
            ]);
            if (recipients.length === 0) {
                return;
            }
            await this.notifier.notify({
                review,
                stepId: step.id,
                event: "cancelled",
                deliveries: [
                    {
                        recipients,
                        message: NotificationMessages.cancelled({
                            contentTitle: review.title,
                            stepTitle: step.title,
                            canceller: ReviewActor.from(fact.actor).nameIn(step.title),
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

export const ReviewCancelledNotifications = ReviewNotificationHandler.createImplementation({
    implementation: ReviewCancelledNotificationsImpl,
    dependencies: [ReviewNotifierService, Logger]
});
