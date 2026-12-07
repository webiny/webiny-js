import { Notifications } from "webiny/admin";
import { PageAfterPublishFailedEventHandler } from "webiny/admin/website-builder/pages";
// Declares `PUBLISH_VALIDATION_FAILED` on the publish use case's errors.
import "../../domain/errors.js";
import { describeIssues } from "./describeIssues.js";

/*
 * A real extension would open its own validation dialog here. The demo shows a second toast next
 * to Webiny's own, so you can see what the handler received.
 */
class PageAfterPublishFailedHandlerImpl implements PageAfterPublishFailedEventHandler.Interface {
    constructor(private notifications: Notifications.Interface) {}

    async handle(event: PageAfterPublishFailedEventHandler.Event) {
        const { id, error } = event.payload;
        console.info("[publishValidation] PageAfterPublishFailedEvent", { id, error });

        if (!error.is("PUBLISH_VALIDATION_FAILED")) {
            return;
        }

        this.notifications.warning({
            title: `Publish validation handler: ${error.data.issues.length} issues for ${id}`,
            description: describeIssues(error.data.issues)
        });
    }
}

export const PageAfterPublishFailedHandler =
    PageAfterPublishFailedEventHandler.createImplementation({
        implementation: PageAfterPublishFailedHandlerImpl,
        dependencies: [Notifications]
    });
