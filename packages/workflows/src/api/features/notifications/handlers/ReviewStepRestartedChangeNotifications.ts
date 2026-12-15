import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationRecipients } from "~/api/domain/notifications/NotificationRecipients.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewChangeNotifierService } from "~/api/features/notifications/ReviewChangeNotifierService/abstractions.js";

/**
 * Sends the silent change message when a failed step is restarted (R253, R254): to the requester
 * and the current owner, minus the actor when the actor is a user. Catches everything (R182,
 * R87).
 */
class ReviewStepRestartedChangeNotificationsImpl implements ReviewNotificationHandler.Interface {
    public constructor(
        private changeNotifier: ReviewChangeNotifierService.Interface,
        private logger: Logger.Interface
    ) {}

    public canHandle(fact: ReviewFact): boolean {
        return fact.type === "stepRestarted";
    }

    public async handle({ review, fact }: ReviewNotificationHandler.Params): Promise<void> {
        if (fact.type !== "stepRestarted") {
            return;
        }
        try {
            const recipientIds = NotificationRecipients.forReviewChange(review, fact.actor);
            await this.changeNotifier.notify({
                review,
                stepId: fact.change.stepId,
                kind: "stepRestarted",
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

export const ReviewStepRestartedChangeNotifications =
    ReviewNotificationHandler.createImplementation({
        implementation: ReviewStepRestartedChangeNotificationsImpl,
        dependencies: [ReviewChangeNotifierService, Logger]
    });
