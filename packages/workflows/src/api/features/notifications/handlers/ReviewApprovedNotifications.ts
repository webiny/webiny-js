import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationMessages } from "~/api/domain/notifications/NotificationMessages.js";
import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/abstractions.js";

/**
 * Tells the requester every step approved the revision (R181, R183). The channels are the last
 * step's: it is the step that approved. Catches everything (R182, R87).
 */
class ReviewApprovedNotificationsImpl implements ReviewNotificationHandler.Interface {
    public constructor(
        private notifier: ReviewNotifierService.Interface,
        private logger: Logger.Interface
    ) {}

    public canHandle(fact: ReviewFact): boolean {
        return fact.type === "approved";
    }

    public async handle({ review, fact }: ReviewNotificationHandler.Params): Promise<void> {
        if (fact.type !== "approved") {
            return;
        }
        try {
            const step = review.steps[review.steps.length - 1];
            if (!step) {
                this.logger.error(
                    { reviewId: review.id, stepId: null },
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
                event: "approved",
                deliveries: [
                    {
                        recipients,
                        message: NotificationMessages.approved({ contentTitle: review.title })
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

export const ReviewApprovedNotifications = ReviewNotificationHandler.createImplementation({
    implementation: ReviewApprovedNotificationsImpl,
    dependencies: [ReviewNotifierService, Logger]
});
