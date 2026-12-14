import { ReviewStepRejectedEventHandler } from "@webiny/api-workflows/features/review/RejectReviewStep/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ReviewRecipientReadFilter } from "@webiny/api-workflows/features/notifications/ReviewRecipientReadFilter/index.js";
import { getErrorLogFields } from "@webiny/api-workflows/features/notifications/shared/getErrorLogFields.js";
import { CreateNotificationUseCase } from "@webiny/notifications/api/features/CreateNotification/index.js";
import { NotificationType } from "@webiny/notifications/api/domain/notification/abstractions.js";
import { WorkflowModelParserService } from "@webiny/api-workflows/features/model/WorkflowModelParserService/index.js";
import { buildRejectedMessage } from "@webiny/api-workflows/domain/notifications/messages/buildRejectedMessage.js";
import { getActorName } from "@webiny/api-workflows/domain/notifications/getActorName.js";
import { getReviewNotificationLink } from "./getReviewNotificationLink.js";
import { toNotificationActor } from "./toNotificationActor.js";

const CREATE_TEXT = "Could not store a workflow rejection notification in the inbox.";

// Tells the requester in the inbox that a step of their review was rejected.
class WorkflowRejectedNotificationHandlerImpl implements ReviewStepRejectedEventHandler.Interface {
    constructor(
        private createNotification: CreateNotificationUseCase.Interface,
        private modelParser: WorkflowModelParserService.Interface,
        private readFilter: ReviewRecipientReadFilter.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: ReviewStepRejectedEventHandler.Event) {
        const review = event.payload.review;
        const recipientId = review.createdBy?.id;
        // Who decided comes from the fact, not the current identity: an AI or automation step
        // decides while running as the requester (R149), and must still notify them. Only a
        // requester deciding their own step is not told.
        const actor = event.payload.fact.actor;
        if (!recipientId || (actor.type === "user" && actor.id === recipientId)) {
            return;
        }
        /*
         * The rejection is already saved: a failure here is logged (code and name only) and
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
            const step = review.steps.find(item => item.id === event.payload.fact.change.stepId);
            const stepTitle = step?.title ?? "";
            // The design's in-app body: who rejected it and why (D107, D126).
            const message = buildRejectedMessage({
                contentTitle: review.title,
                stepTitle,
                decider: getActorName(actor, stepTitle),
                comment: event.payload.fact.comment
            });
            const parsedModel = this.modelParser.parse(review.model);
            const link = getReviewNotificationLink(parsedModel, review.targetId);
            const notificationActor = toNotificationActor(actor, stepTitle);

            const created = await this.createNotification.execute({
                recipientId,
                type: NotificationType.rejected,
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

export const WorkflowRejectedNotificationHandler =
    ReviewStepRejectedEventHandler.createImplementation({
        implementation: WorkflowRejectedNotificationHandlerImpl,
        dependencies: [
            CreateNotificationUseCase,
            WorkflowModelParserService,
            ReviewRecipientReadFilter,
            Logger
        ]
    });
