import { ReviewApprovedEventHandler } from "@webiny/api-workflows/features/review/ApproveReviewStep/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ReviewRecipientReadFilter } from "@webiny/api-workflows/features/notifications/ReviewRecipientReadFilter/index.js";
import { getErrorLogFields } from "@webiny/api-workflows/features/notifications/shared/getErrorLogFields.js";
import { CreateNotificationUseCase } from "@webiny/notifications/api/features/CreateNotification/index.js";
import { NotificationType } from "@webiny/notifications/api/domain/notification/abstractions.js";
import { WorkflowModelParserService } from "@webiny/api-workflows/features/model/WorkflowModelParserService/index.js";
import { buildApprovedMessage } from "@webiny/api-workflows/domain/notifications/messages/buildApprovedMessage.js";
import { getReviewNotificationLink } from "./getReviewNotificationLink.js";
import { toNotificationActor } from "./toNotificationActor.js";

const CREATE_TEXT = "Could not store a workflow approval notification in the inbox.";

// Tells the requester in the inbox that every step of their review approved it. Single steps are
// not announced: the design has no per-step approval notice.
class WorkflowApprovedNotificationHandlerImpl implements ReviewApprovedEventHandler.Interface {
    constructor(
        private createNotification: CreateNotificationUseCase.Interface,
        private modelParser: WorkflowModelParserService.Interface,
        private readFilter: ReviewRecipientReadFilter.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: ReviewApprovedEventHandler.Event) {
        const review = event.payload.review;
        const recipientId = review.createdBy?.id;
        // Who decided comes from the fact, not the current identity: an AI or automation step
        // decides while running as the requester (R149), and must still notify them. Only a
        // requester deciding the last step themselves is not told.
        const actor = event.payload.fact.actor;
        if (!recipientId || (actor.type === "user" && actor.id === recipientId)) {
            return;
        }
        /*
         * The approval is already saved: a failure here is logged (code and name only) and
         * never fails it.
         */
        try {
            // Only a requester who can still read the content is told.
            const readers = await this.readFilter.filter({
                review,
                recipientIds: [recipientId]
            });
            if (readers.length === 0) {
                return;
            }
            // The last step is the one that approved the review.
            const step = review.steps[review.steps.length - 1];
            const parsedModel = this.modelParser.parse(review.model);
            const link = getReviewNotificationLink(parsedModel, review.targetId);
            const notificationActor = toNotificationActor(actor, step?.title ?? "");
            const message = buildApprovedMessage({ contentTitle: review.title });

            const created = await this.createNotification.execute({
                recipientId,
                type: NotificationType.approved,
                actor: notificationActor,
                title: review.title,
                snippet: message.body,
                link
            });
            if (created.isFail()) {
                const logFields = getErrorLogFields(created.error);
                this.logger.error({ ...logFields, reviewId: review.id, recipientId }, CREATE_TEXT);
            }
        } catch (error) {
            const logFields = getErrorLogFields(error);
            this.logger.error({ ...logFields, reviewId: review.id, recipientId }, CREATE_TEXT);
        }
    }
}

export const WorkflowApprovedNotificationHandler = ReviewApprovedEventHandler.createImplementation({
    implementation: WorkflowApprovedNotificationHandlerImpl,
    dependencies: [
        CreateNotificationUseCase,
        WorkflowModelParserService,
        ReviewRecipientReadFilter,
        Logger
    ]
});
