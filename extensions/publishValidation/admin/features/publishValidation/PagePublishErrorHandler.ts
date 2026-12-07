import { Notifications } from "webiny/admin";
import { PagePublishErrorEventHandler } from "webiny/admin/website-builder/pages";
// Also declares `PUBLISH_VALIDATION_FAILED` on the publish use case's errors.
import { PublishValidationFailedError } from "../../domain/errors.js";

/*
 * A real extension would open its own validation dialog here. The demo shows a second toast next
 * to Webiny's own, so you can see what the handler received.
 */
class PagePublishErrorHandlerImpl implements PagePublishErrorEventHandler.Interface {
    constructor(private notifications: Notifications.Interface) {}

    async handle(event: PagePublishErrorEventHandler.Event) {
        const { id, error } = event.payload;
        console.info("[publishValidation] PagePublishErrorEvent", { id, error });

        if (!error.is("PUBLISH_VALIDATION_FAILED")) {
            return;
        }

        this.notifications.warning({
            title: `Publish validation handler: ${error.data.issues.length} issues for ${id}`,
            description: PublishValidationFailedError.describeIssues(error.data.issues)
        });
    }
}

export const PagePublishErrorHandler = PagePublishErrorEventHandler.createImplementation({
    implementation: PagePublishErrorHandlerImpl,
    dependencies: [Notifications]
});
