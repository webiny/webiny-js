import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ConcurrencySlots } from "@webiny/utils";
import { ReviewNotificationSink } from "@webiny/api-workflows/features/notifications/ReviewNotificationSink/index.js";
import { WorkflowModelParserService } from "@webiny/api-workflows/features/model/WorkflowModelParserService/index.js";
import { getErrorLogFields } from "@webiny/api-workflows/features/notifications/shared/getErrorLogFields.js";
import { CreateNotificationUseCase } from "@webiny/notifications/api/features/CreateNotification/index.js";
import { NotificationType } from "@webiny/notifications/api/domain/notification/abstractions.js";
import { getReviewNotificationLink } from "./getReviewNotificationLink.js";
import { toNotificationActor } from "./toNotificationActor.js";

/** At most this many inbox writes run at once. */
const CREATE_CONCURRENCY = 5;

const CREATE_TEXT = "Could not store a workflow review notification in the inbox.";

interface RequestedNotification {
    recipientId: string;
    snippet: string;
}

/*
 * Tells the new owner of a step (reached or reassigned, `assigned`), or the members of its pool
 * (`poolReached`), in the inbox that a review waits for them (D6): the websocket toast is lost when
 * nobody is connected, e.g. when an AI step hands over from a background task. The requester asked
 * for the review, so they are named as the actor. Other events are ignored: approved and rejected
 * have their own handlers.
 */
class WorkflowReviewRequestedNotificationSinkImpl implements ReviewNotificationSink.Interface {
    constructor(
        private createNotification: CreateNotificationUseCase.Interface,
        private modelParser: WorkflowModelParserService.Interface,
        private logger: Logger.Interface
    ) {}

    async receive(params: ReviewNotificationSink.Params) {
        const { review, stepId, event, deliveries } = params;
        if (event !== "assigned" && event !== "poolReached") {
            return;
        }
        const requester = review.createdBy;
        if (!requester) {
            return;
        }
        const step = review.steps.find(item => item.id === stepId);
        const actor = toNotificationActor(requester, step?.title ?? "");
        const parsedModel = this.modelParser.parse(review.model);
        const link = getReviewNotificationLink(parsedModel, review.targetId);

        // The notifier removes duplicates within a delivery; handlers put a person in one only.
        const notifications: RequestedNotification[] = deliveries.flatMap(delivery => {
            return delivery.recipients.map(recipient => {
                return { recipientId: recipient.id, snippet: delivery.message.body };
            });
        });

        // The inbox has no create-multiple: one write per recipient.
        const slots = new ConcurrencySlots(CREATE_CONCURRENCY);
        const runs = notifications.map(async notification => {
            await slots.acquire();
            try {
                const created = await this.createNotification.execute({
                    recipientId: notification.recipientId,
                    type: NotificationType.reviewRequested,
                    actor,
                    title: review.title,
                    snippet: notification.snippet,
                    link
                });
                if (created.isFail()) {
                    const logFields = getErrorLogFields(created.error);
                    this.logger.error(
                        {
                            ...logFields,
                            reviewId: review.id,
                            recipientId: notification.recipientId,
                            event
                        },
                        CREATE_TEXT
                    );
                }
            } catch (error) {
                // Code and name only: a storage error message can embed anything.
                const logFields = getErrorLogFields(error);
                this.logger.error(
                    {
                        ...logFields,
                        reviewId: review.id,
                        recipientId: notification.recipientId,
                        event
                    },
                    CREATE_TEXT
                );
            } finally {
                slots.release();
            }
        });
        await Promise.all(runs);
    }
}

export const WorkflowReviewRequestedNotificationSink = ReviewNotificationSink.createImplementation({
    implementation: WorkflowReviewRequestedNotificationSinkImpl,
    dependencies: [CreateNotificationUseCase, WorkflowModelParserService, Logger]
});
