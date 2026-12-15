import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationMessages } from "~/api/domain/notifications/NotificationMessages.js";
import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/abstractions.js";

/**
 * Tells the previous owner of a step that somebody took it over (D111, R181, R183), unless the
 * taker opted out (`fact.notifyPreviousOwner`, R185) or the previous owner is an AI or an
 * automation. Catches everything (R182, R87).
 */
class ReviewStepTakenOverNotificationsImpl implements ReviewNotificationHandler.Interface {
    public constructor(
        private notifier: ReviewNotifierService.Interface,
        private logger: Logger.Interface
    ) {}

    public canHandle(fact: ReviewFact): boolean {
        return fact.type === "stepTakenOver";
    }

    public async handle({ review, fact }: ReviewNotificationHandler.Params): Promise<void> {
        if (fact.type !== "stepTakenOver") {
            return;
        }
        try {
            if (!fact.notifyPreviousOwner || fact.previousOwner.type !== "user") {
                return;
            }

            const step = review.steps.find(item => item.id === fact.change.stepId);
            if (!step) {
                this.logger.error(
                    { reviewId: review.id, stepId: fact.change.stepId },
                    "Could not find the step for a workflow notification."
                );
                return;
            }

            const recipients = ReviewActor.from(fact.actor).withoutSelf([
                { id: fact.previousOwner.id, displayName: fact.previousOwner.displayName }
            ]);
            if (recipients.length === 0) {
                return;
            }
            await this.notifier.notify({
                review,
                stepId: step.id,
                event: "takenOver",
                deliveries: [
                    {
                        recipients,
                        message: NotificationMessages.takenOver({
                            contentTitle: review.title,
                            stepTitle: step.title,
                            taker: ReviewActor.from(fact.actor).nameIn(step.title)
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

export const ReviewStepTakenOverNotifications = ReviewNotificationHandler.createImplementation({
    implementation: ReviewStepTakenOverNotificationsImpl,
    dependencies: [ReviewNotifierService, Logger]
});
