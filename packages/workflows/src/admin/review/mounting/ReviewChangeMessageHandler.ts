import type { IncomingGenericData } from "@webiny/app-websockets/types.js";
import { WebsocketEventHandler } from "@webiny/app-websockets/events/abstractions.js";
import { ReviewActivity } from "~/admin/review/activity/abstractions.js";
import { ReviewContentAdapter } from "~/admin/review/content/abstractions.js";
import type { WorkflowReviewChangedData } from "~/admin/review/notifications/abstractions.js";
import { WORKFLOWS_REVIEW_CHANGED_WEBSOCKET_ACTION } from "~/shared/notifications/constants.js";

interface WorkflowReviewChangedMessage extends IncomingGenericData {
    data?: WorkflowReviewChangedData;
}

class ReviewChangeMessageHandlerImpl implements WebsocketEventHandler.Interface {
    constructor(
        private activity: ReviewActivity.Interface,
        private adapters: ReviewContentAdapter.Interface[]
    ) {}

    async handle(event: WebsocketEventHandler.Event): Promise<void> {
        if (event.payload.action !== WORKFLOWS_REVIEW_CHANGED_WEBSOCKET_ACTION) {
            return;
        }

        const message: WorkflowReviewChangedMessage = event.payload;
        const data = message.data;
        if (!data || typeof data.namespace !== "string") {
            return;
        }
        const namespace = data.namespace;
        if (!this.adapters.some(adapter => adapter.canHandle(namespace))) {
            return;
        }

        let reviewId: string | null = null;
        if (typeof data.reviewId === "string") {
            reviewId = data.reviewId;
        }
        let targetRevisionId: string | null = null;
        if (typeof data.targetRevisionId === "string") {
            targetRevisionId = data.targetRevisionId;
        }

        this.activity.notify({
            namespace: data.namespace,
            source: "remote",
            reviewId,
            targetRevisionId
        });
    }
}

export const ReviewChangeMessageHandler = WebsocketEventHandler.createImplementation({
    implementation: ReviewChangeMessageHandlerImpl,
    dependencies: [ReviewActivity, [ReviewContentAdapter, { multiple: true }]]
});
