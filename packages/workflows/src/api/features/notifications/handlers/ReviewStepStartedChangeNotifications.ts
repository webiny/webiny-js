import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationRecipients } from "~/api/domain/notifications/NotificationRecipients.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ReviewStepStartedEventHandler } from "~/api/features/review/StartReviewStep/index.js";
import { ReviewChangeNotifierService } from "~/api/features/notifications/ReviewChangeNotifierService/abstractions.js";

/**
 * Sends the silent change message when a pool step is started (R253, R254): to the requester and
 * the current owner, minus the actor when the actor is a user. The starter becomes the owner, so
 * the requester is usually the only recipient. Catches everything (R182, R87).
 */
class ReviewStepStartedChangeNotificationsImpl implements ReviewStepStartedEventHandler.Interface {
    public constructor(
        private changeNotifier: ReviewChangeNotifierService.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: ReviewStepStartedEventHandler.Event): Promise<void> {
        const { review, fact } = event.payload;
        try {
            const recipientIds = NotificationRecipients.forReviewChange(review, fact.actor);
            await this.changeNotifier.notify({
                review,
                stepId: fact.change.stepId,
                kind: "stepStarted",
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

export const ReviewStepStartedChangeNotifications =
    ReviewStepStartedEventHandler.createImplementation({
        implementation: ReviewStepStartedChangeNotificationsImpl,
        dependencies: [ReviewChangeNotifierService, Logger]
    });
