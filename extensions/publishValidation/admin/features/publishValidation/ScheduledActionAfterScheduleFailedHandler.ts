import { Notifications } from "webiny/admin";
import { ScheduledActionAfterScheduleFailedEventHandler } from "webiny/admin/scheduler";
// Declares `PUBLISH_VALIDATION_FAILED` on the schedule use case's errors.
import "../../domain/errors.js";
import { describeIssues } from "./describeIssues.js";

/*
 * A real extension would open its own validation dialog here. The demo shows a second toast next
 * to Webiny's own, so you can see what the handler received.
 */
class ScheduledActionAfterScheduleFailedHandlerImpl
    implements ScheduledActionAfterScheduleFailedEventHandler.Interface
{
    constructor(private notifications: Notifications.Interface) {}

    async handle(event: ScheduledActionAfterScheduleFailedEventHandler.Event) {
        const payload = event.payload;
        console.info("[publishValidation] ScheduledActionAfterScheduleFailedEvent", payload);

        if (payload.action !== "publish" || !payload.error.is("PUBLISH_VALIDATION_FAILED")) {
            return;
        }

        this.notifications.warning({
            title: `Schedule validation handler: ${payload.error.data.issues.length} issues for ${payload.id}`,
            description: describeIssues(payload.error.data.issues)
        });
    }
}

export const ScheduledActionAfterScheduleFailedHandler =
    ScheduledActionAfterScheduleFailedEventHandler.createImplementation({
        implementation: ScheduledActionAfterScheduleFailedHandlerImpl,
        dependencies: [Notifications]
    });
