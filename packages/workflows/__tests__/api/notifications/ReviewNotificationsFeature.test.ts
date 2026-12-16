import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { PROJECT_PACKAGE_FEATURE_NAME } from "@webiny/wcp/types.js";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { ReviewApprovedEventHandler } from "~/api/features/review/ApproveReviewStep/events.js";
import { ReviewStepApprovedEventHandler } from "~/api/features/review/ApproveReviewStep/events.js";
import { ReviewCancelledEventHandler } from "~/api/features/review/CancelReview/events.js";
import { ReviewRequestedEventHandler } from "~/api/features/review/RequestReview/events.js";
import { ReviewStepFailedEventHandler } from "~/api/features/review/shared/events.js";
import { ReviewStepReachedEventHandler } from "~/api/features/review/ReviewStepReacher/events.js";
import { ReviewStepReassignedEventHandler } from "~/api/features/review/ReassignReviewStep/events.js";
import { ReviewStepRejectedEventHandler } from "~/api/features/review/RejectReviewStep/events.js";
import { ReviewStepRestartedEventHandler } from "~/api/features/review/RestartReviewStep/events.js";
import { ReviewStepStartedEventHandler } from "~/api/features/review/StartReviewStep/events.js";
import { ReviewStepTakenOverEventHandler } from "~/api/features/review/TakeOverReviewStep/events.js";
import { NotificationRecipientService } from "~/api/features/notifications/NotificationRecipientService/index.js";
import { ReviewChangeNotifierService } from "~/api/features/notifications/ReviewChangeNotifierService/index.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewNotificationQueue } from "~/api/features/notifications/ReviewNotificationQueue/index.js";
import { ReviewNotificationTaskTrigger } from "~/api/features/notifications/ReviewNotificationTaskTrigger/index.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/index.js";
import { ReviewTargetLink } from "~/api/features/notifications/ReviewTargetLink/index.js";
import { ReviewTargetLinkService } from "~/api/features/notifications/ReviewTargetLinkService/index.js";
import { ReviewWebsocketSender } from "~/api/features/notifications/ReviewWebsocketSender/index.js";
import { ReviewStepReachedNotifications } from "~/api/features/notifications/handlers/ReviewStepReachedNotifications.js";
import { ReviewStepReassignedNotifications } from "~/api/features/notifications/handlers/ReviewStepReassignedNotifications.js";
import { ReviewStepTakenOverNotifications } from "~/api/features/notifications/handlers/ReviewStepTakenOverNotifications.js";
import { ReviewStepRejectedNotifications } from "~/api/features/notifications/handlers/ReviewStepRejectedNotifications.js";
import { ReviewStepFailedNotifications } from "~/api/features/notifications/handlers/ReviewStepFailedNotifications.js";
import { ReviewApprovedNotifications } from "~/api/features/notifications/handlers/ReviewApprovedNotifications.js";
import { ReviewCancelledNotifications } from "~/api/features/notifications/handlers/ReviewCancelledNotifications.js";
import { ReviewRequestedChangeNotifications } from "~/api/features/notifications/handlers/ReviewRequestedChangeNotifications.js";
import { ReviewStepStartedChangeNotifications } from "~/api/features/notifications/handlers/ReviewStepStartedChangeNotifications.js";
import { ReviewStepApprovedChangeNotifications } from "~/api/features/notifications/handlers/ReviewStepApprovedChangeNotifications.js";
import { ReviewStepRestartedChangeNotifications } from "~/api/features/notifications/handlers/ReviewStepRestartedChangeNotifications.js";

const HANDLERS: (new (...args: never[]) => unknown)[] = [
    ReviewStepReachedNotifications,
    ReviewStepReassignedNotifications,
    ReviewStepTakenOverNotifications,
    ReviewStepRejectedNotifications,
    ReviewStepFailedNotifications,
    ReviewApprovedNotifications,
    ReviewCancelledNotifications,
    ReviewRequestedChangeNotifications,
    ReviewStepStartedChangeNotifications,
    ReviewStepApprovedChangeNotifications,
    ReviewStepRestartedChangeNotifications
];

const REVIEW_EVENT_HANDLERS = [
    ReviewRequestedEventHandler,
    ReviewStepReachedEventHandler,
    ReviewStepStartedEventHandler,
    ReviewStepTakenOverEventHandler,
    ReviewStepReassignedEventHandler,
    ReviewStepApprovedEventHandler,
    ReviewApprovedEventHandler,
    ReviewStepRejectedEventHandler,
    ReviewStepFailedEventHandler,
    ReviewStepRestartedEventHandler,
    ReviewCancelledEventHandler
];

describe("ReviewNotificationsFeature registration", () => {
    it("registers the notifier, the sender, the change notifier, the recipient and link services once", async () => {
        const { context } = await createContextHandler();
        const { container } = context;

        expect(container.resolveAll(ReviewNotifierService)).toHaveLength(1);
        expect(container.resolveAll(ReviewWebsocketSender)).toHaveLength(1);
        expect(container.resolveAll(ReviewChangeNotifierService)).toHaveLength(1);
        expect(container.resolveAll(NotificationRecipientService)).toHaveLength(1);
        expect(container.resolveAll(ReviewTargetLinkService)).toHaveLength(1);
        expect(container.resolveAll(ReviewTargetLink)).toHaveLength(0);
    });

    it("registers the eleven notification handlers, in registration order, and resolves their dependencies", async () => {
        const { context } = await createContextHandler();

        const handlers = context.container.resolveAll(ReviewNotificationHandler);

        expect(handlers).toHaveLength(HANDLERS.length);
        HANDLERS.forEach((implementation, index) => {
            expect(handlers[index]).toBeInstanceOf(implementation);
        });
    });

    it("leaves no notification handler on a review event", async () => {
        const { context } = await createContextHandler();

        for (const abstraction of REVIEW_EVENT_HANDLERS) {
            const handlers = context.container.resolveAll(abstraction);
            for (const handler of handlers) {
                for (const implementation of HANDLERS) {
                    expect(handler).not.toBeInstanceOf(implementation);
                }
            }
        }
    });

    it("registers the queue and the trigger", async () => {
        const { context } = await createContextHandler({ notificationTasks: "queued" });

        expect(context.container.resolveAll(ReviewNotificationQueue)).toHaveLength(1);
        expect(context.container.resolveAll(ReviewNotificationTaskTrigger)).toHaveLength(1);
    });

    it("registers nothing without the advancedPublishingWorkflow license", async () => {
        const license = createTestWcpLicense();
        license.package.features[PROJECT_PACKAGE_FEATURE_NAME.APW] = { enabled: false };
        const { context } = await createContextHandler({ testProjectLicense: license });

        expect(context.container.resolveAll(ReviewNotifierService)).toHaveLength(0);
        expect(context.container.resolveAll(ReviewWebsocketSender)).toHaveLength(0);
        expect(context.container.resolveAll(ReviewChangeNotifierService)).toHaveLength(0);
        expect(context.container.resolveAll(ReviewNotificationHandler)).toHaveLength(0);
        expect(context.container.resolveAll(ReviewNotificationQueue)).toHaveLength(0);
    });
});
