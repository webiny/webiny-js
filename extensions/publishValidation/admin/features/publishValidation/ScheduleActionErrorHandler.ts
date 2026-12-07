import { Notifications } from "webiny/admin";
import { ScheduleActionErrorEventHandler } from "webiny/admin/scheduler";
// Also declares `PUBLISH_VALIDATION_FAILED` on the schedule use case's errors.
import { PublishValidationFailedError } from "../../domain/errors.js";

/*
 * A real extension would open its own validation dialog here. The demo shows a second toast next
 * to Webiny's own, so you can see what the handler received.
 */
class ScheduleActionErrorHandlerImpl implements ScheduleActionErrorEventHandler.Interface {
    constructor(private notifications: Notifications.Interface) {}

    async handle(event: ScheduleActionErrorEventHandler.Event) {
        const payload = event.payload;
        console.info("[publishValidation] ScheduleActionErrorEvent", payload);

        if (payload.action !== "publish" || !payload.error.is("PUBLISH_VALIDATION_FAILED")) {
            return;
        }

        this.notifications.warning({
            title: `Schedule validation handler: ${payload.error.data.issues.length} issues for ${payload.id}`,
            description: PublishValidationFailedError.describeIssues(payload.error.data.issues)
        });
    }
}

export const ScheduleActionErrorHandler = ScheduleActionErrorEventHandler.createImplementation({
    implementation: ScheduleActionErrorHandlerImpl,
    dependencies: [Notifications]
});
