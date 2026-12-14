import { Logger } from "@webiny/api-core/features/logger/index.js";
import { getErrorLogFields } from "~/api/features/notifications/shared/getErrorLogFields.js";
import { getReviewChangeRecipients } from "~/api/domain/notifications/getReviewChangeRecipients.js";
import { ReviewStepRestartedEventHandler } from "~/api/features/review/RestartReviewStep/index.js";
import { ReviewChangeNotifierService } from "~/api/features/notifications/ReviewChangeNotifierService/abstractions.js";

/**
 * Sends the silent change message when a failed step is restarted (R253, R254): to the requester
 * and the current owner, minus the actor when the actor is a user. Catches everything (R182,
 * R87).
 */
class ReviewStepRestartedChangeNotificationsImpl
    implements ReviewStepRestartedEventHandler.Interface
{
    public constructor(
        private changeNotifier: ReviewChangeNotifierService.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: ReviewStepRestartedEventHandler.Event): Promise<void> {
        const { review, fact } = event.payload;
        try {
            const recipientIds = getReviewChangeRecipients(review, fact.actor);
            await this.changeNotifier.notify({
                review,
                stepId: fact.change.stepId,
                kind: "stepRestarted",
                recipientIds
            });
        } catch (error) {
            this.logger.error(
                { ...getErrorLogFields(error), reviewId: review.id, event: fact.type },
                "A workflow notification handler failed."
            );
        }
    }
}

export const ReviewStepRestartedChangeNotifications =
    ReviewStepRestartedEventHandler.createImplementation({
        implementation: ReviewStepRestartedChangeNotificationsImpl,
        dependencies: [ReviewChangeNotifierService, Logger]
    });
