import type { IncomingGenericData } from "@webiny/app-websockets/types.js";
import { WebsocketEventHandler } from "@webiny/app-websockets/events/abstractions.js";
import { ReviewContentAdapter } from "~/admin/review/content/abstractions.js";
import { ReviewNotificationService } from "~/admin/review/notifications/abstractions.js";
import type { WorkflowsNotificationData } from "~/admin/review/notifications/abstractions.js";
import { WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION } from "~/shared/notifications/constants.js";

interface WorkflowsNotificationMessage extends IncomingGenericData {
    data?: WorkflowsNotificationData;
}

class ReviewNotificationHandlerImpl implements WebsocketEventHandler.Interface {
    constructor(
        private service: ReviewNotificationService.Interface,
        private adapters: ReviewContentAdapter.Interface[]
    ) {}

    async handle(event: WebsocketEventHandler.Event): Promise<void> {
        if (event.payload.action !== WORKFLOWS_NOTIFICATION_WEBSOCKET_ACTION) {
            return;
        }

        const message: WorkflowsNotificationMessage = event.payload;
        const data = message.data;
        if (!data || typeof data.namespace !== "string") {
            return;
        }
        const namespace = data.namespace;
        const adapter = this.adapters.find(item => item.canHandle(namespace));
        if (!adapter) {
            return;
        }

        // A toast must never break the event publisher: log and drop a failure.
        try {
            const url = adapter.getContentUrl({
                namespace: data.namespace,
                targetId: data.targetId,
                targetRevisionId: data.targetRevisionId,
                contentTypeId: null
            });
            this.service.handle({ data, url });
        } catch (error) {
            console.error("[ReviewNotificationHandler] A notification failed.", error);
        }
    }
}

export const ReviewNotificationHandler = WebsocketEventHandler.createImplementation({
    implementation: ReviewNotificationHandlerImpl,
    dependencies: [ReviewNotificationService, [ReviewContentAdapter, { multiple: true }]]
});
