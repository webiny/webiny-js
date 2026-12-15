import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationRecipients } from "~/api/domain/notifications/NotificationRecipients.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewChangeNotifierService } from "~/api/features/notifications/ReviewChangeNotifierService/abstractions.js";

/**
 * Sends the silent change message when a review is requested (R253, R254): to the requester and
 * the current owner, minus the actor when the actor is a user. The step is the review's current
 * step. Catches everything (R182, R87).
 */
class ReviewRequestedChangeNotificationsImpl implements ReviewNotificationHandler.Interface {
    public constructor(
        private changeNotifier: ReviewChangeNotifierService.Interface,
        private logger: Logger.Interface
    ) {}

    public canHandle(fact: ReviewFact): boolean {
        return fact.type === "requested";
    }

    public async handle({ review, fact }: ReviewNotificationHandler.Params): Promise<void> {
        if (fact.type !== "requested") {
            return;
        }
        try {
            const recipientIds = NotificationRecipients.forReviewChange(review, fact.actor);
            await this.changeNotifier.notify({
                review,
                stepId: review.currentStepId,
                kind: "requested",
                recipientIds
            });
        } catch (error) {
            this.logger.error(
                { ...ErrorLogFields.from(error), reviewId: review.id, event: fact.type },
                "A workflow notification handler failed."
            );
        }
    }
}

export const ReviewRequestedChangeNotifications = ReviewNotificationHandler.createImplementation({
    implementation: ReviewRequestedChangeNotificationsImpl,
    dependencies: [ReviewChangeNotifierService, Logger]
});
