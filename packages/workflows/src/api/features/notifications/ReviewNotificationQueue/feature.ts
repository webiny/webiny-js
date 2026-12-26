import { createFeature } from "@webiny/feature/api";
import { ReviewNotificationQueue } from "./ReviewNotificationQueue.js";

export const ReviewNotificationQueueFeature = createFeature({
    name: "WorkflowNotifications/ReviewNotificationQueue",
    register(container) {
        container.register(ReviewNotificationQueue).inContainerScope();
    }
});
