import { PageBeforePublishEventHandler } from "webiny/api/website-builder/page";
import { PublishValidationFailedError } from "../../domain/errors.js";
import { PublishValidator } from "./abstractions.js";

/** Rejects publishing a page that fails validation, with every issue in `data.issues`. */
class PagePublishValidationHandlerImpl implements PageBeforePublishEventHandler.Interface {
    constructor(private validator: PublishValidator.Interface) {}

    async handle(event: PageBeforePublishEventHandler.Event) {
        const issues = this.validator.validate(event.payload.page);
        if (issues.length > 0) {
            throw new PublishValidationFailedError(issues);
        }
    }
}

export const PagePublishValidationHandler = PageBeforePublishEventHandler.createImplementation({
    implementation: PagePublishValidationHandlerImpl,
    dependencies: [PublishValidator]
});
