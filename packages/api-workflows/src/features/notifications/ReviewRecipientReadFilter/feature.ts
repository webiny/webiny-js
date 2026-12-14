import { createFeature } from "@webiny/feature/api";
import { ReviewRecipientReadFilter } from "./ReviewRecipientReadFilter.js";

export const ReviewRecipientReadFilterFeature = createFeature({
    name: "WorkflowNotifications/ReviewRecipientReadFilter",
    register(container) {
        container.register(ReviewRecipientReadFilter);
    }
});
