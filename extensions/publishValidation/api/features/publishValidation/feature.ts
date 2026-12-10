import { createFeature } from "webiny/api";
import { PublishValidator } from "./PublishValidator.js";
import { PagePublishValidationHandler } from "./PagePublishValidationHandler.js";
import { ScheduleActionValidationDecorator } from "./ScheduleActionValidationDecorator.js";

/**
 * Rejects publishing, or scheduling a publish of, a page that fails validation, with
 * `PUBLISH_VALIDATION_FAILED` and every issue in `data.issues`.
 */
export default createFeature({
    name: "PublishValidation/PublishValidation",
    register(container) {
        container.register(PublishValidator).inSingletonScope();
        container.register(PagePublishValidationHandler);
        container.registerDecorator(ScheduleActionValidationDecorator);
    }
});
