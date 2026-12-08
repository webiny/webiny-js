import { createFeature } from "webiny/admin";
import { PagePublishErrorHandler } from "./PagePublishErrorHandler.js";
import { ScheduleActionErrorHandler } from "./ScheduleActionErrorHandler.js";

/**
 * Reacts when publishing, or scheduling a publish of, a page fails with
 * `PUBLISH_VALIDATION_FAILED`.
 */
export const PublishValidationFeature = createFeature({
    name: "PublishValidation/PublishValidation",
    register(container) {
        container.register(PagePublishErrorHandler);
        container.register(ScheduleActionErrorHandler);
    }
});
