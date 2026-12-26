import { createFeature } from "@webiny/feature/api";
import { ReviewNotificationTaskTrigger } from "./ReviewNotificationTaskTrigger.js";

export const ReviewNotificationTaskTriggerFeature = createFeature({
    name: "WorkflowNotifications/ReviewNotificationTaskTrigger",
    register(container) {
        container.register(ReviewNotificationTaskTrigger);
    }
});
