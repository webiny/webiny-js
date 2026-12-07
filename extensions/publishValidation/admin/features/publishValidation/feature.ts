import { createFeature } from "webiny/admin";
import { PageAfterPublishFailedHandler } from "./PageAfterPublishFailedHandler.js";
import { ScheduledActionAfterScheduleFailedHandler } from "./ScheduledActionAfterScheduleFailedHandler.js";

/**
 * Reacts when publishing, or scheduling a publish of, a page fails with
 * `PUBLISH_VALIDATION_FAILED`.
 */
export const PublishValidationFeature = createFeature({
    name: "PublishValidation/PublishValidation",
    register(container) {
        container.register(PageAfterPublishFailedHandler);
        container.register(ScheduledActionAfterScheduleFailedHandler);
    }
});
