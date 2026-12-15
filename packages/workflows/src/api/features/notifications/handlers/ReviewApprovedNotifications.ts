import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationMessages } from "~/api/domain/notifications/NotificationMessages.js";
import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ReviewApprovedEventHandler } from "~/api/features/review/ApproveReviewStep/index.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/abstractions.js";

/**
 * Tells the requester every step approved the revision (R181, R183). The channels are the last
 * step's: it is the step that approved. Catches everything (R182, R87).
 */
class ReviewApprovedNotificationsImpl implements ReviewApprovedEventHandler.Interface {
    public constructor(
        private notifier: ReviewNotifierService.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: ReviewApprovedEventHandler.Event): Promise<void> {
        const { review, fact } = event.payload;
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

export const ReviewApprovedNotifications = ReviewApprovedEventHandler.createImplementation({
    implementation: ReviewApprovedNotificationsImpl,
    dependencies: [ReviewNotifierService, Logger]
});
