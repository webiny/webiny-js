import { ErrorLogFields } from "~/api/features/notifications/shared/ErrorLogFields.js";
import { NotificationMessages } from "~/api/domain/notifications/NotificationMessages.js";
import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/abstractions.js";

/**
 * Tells the new owner of a reassigned step that it is theirs and the old owner (a user) that they
 * no longer own it (R181, R183). Catches everything (R182, R87).
 */
class ReviewStepReassignedNotificationsImpl implements ReviewNotificationHandler.Interface {
    public constructor(
        private notifier: ReviewNotifierService.Interface,
        private logger: Logger.Interface
    ) {}

    public canHandle(fact: ReviewFact): boolean {
        return fact.type === "stepReassigned";
    }

    public async handle({ review, fact }: ReviewNotificationHandler.Params): Promise<void> {
        if (fact.type !== "stepReassigned") {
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

            // The new owner. Every name goes through `ReviewActor.nameIn` (R189a).
            if (fact.owner.type === "user") {
                const newOwners = ReviewActor.from(fact.actor).withoutSelf([
                    { id: fact.owner.id, displayName: fact.owner.displayName }
                ]);
                if (newOwners.length > 0) {
                    await this.notifier.notify({
                        review,
                        stepId: step.id,
                        event: "assigned",
                        deliveries: [
                            {
                                recipients: newOwners,
                                message: NotificationMessages.assigned({
                                    contentTitle: review.title,
                                    stepTitle: step.title,
                                    reason: null,
                                    reassignedBy: ReviewActor.from(fact.actor).nameIn(step.title)
                                })
                            }
                        ]
                    });
                }
            }

            // The old owner, when it was a user (an awaiting step has none; AI and automation
            // owners are never told, D58).
            if (fact.previousOwner && fact.previousOwner.type === "user") {
                const oldOwners = ReviewActor.from(fact.actor).withoutSelf([
                    { id: fact.previousOwner.id, displayName: fact.previousOwner.displayName }
                ]);
                if (oldOwners.length > 0) {
                    await this.notifier.notify({
                        review,
                        stepId: step.id,
                        event: "reassigned",
                        deliveries: [
                            {
                                recipients: oldOwners,
                                message: NotificationMessages.reassigned({
                                    contentTitle: review.title,
                                    stepTitle: step.title,
                                    operator: ReviewActor.from(fact.actor).nameIn(step.title),
                                    newOwner: ReviewActor.from(fact.owner).nameIn(step.title)
                                })
                            }
                        ]
                    });
                }
            }
        } catch (error) {
            this.logger.error(
                { ...ErrorLogFields.from(error), reviewId: review.id, event: fact.type },
                "A workflow notification handler failed."
            );
        }
    }
}

export const ReviewStepReassignedNotifications = ReviewNotificationHandler.createImplementation({
    implementation: ReviewStepReassignedNotificationsImpl,
    dependencies: [ReviewNotifierService, Logger]
});
