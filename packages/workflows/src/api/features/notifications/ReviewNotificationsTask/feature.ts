import { createFeature } from "@webiny/feature/api";
import { ReviewNotificationsTaskDefinition } from "./ReviewNotificationsTaskDefinition.js";

export const ReviewNotificationsTaskFeature = createFeature({
    name: "WorkflowNotifications/ReviewNotificationsTask",
    register(container) {
        container.register(ReviewNotificationsTaskDefinition);
    }
});
