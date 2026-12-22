import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { captureLoggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { loggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { RecordingReviewNotifier } from "~tests/api/__helpers/RecordingReviewNotifier.js";
import { createNotificationReview } from "~tests/api/__helpers/notificationReviews.js";
import { EDITORIAL_CHANNEL } from "~tests/api/__helpers/notificationReviews.js";
import { LEGAL_CHANNEL } from "~tests/api/__helpers/notificationReviews.js";
import { createUnhandledFact } from "~tests/api/__helpers/fixtures.js";
import { NOW } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import type { ReviewStepFailedFact } from "~/api/domain/review/facts.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/index.js";
import { ReviewStepFailedNotifications } from "~/api/features/notifications/handlers/ReviewStepFailedNotifications.js";

const HANDLER_FAILED = "A workflow notification handler failed.";
const REASON = "The automation failed.";

const AUTOMATION_ACTOR: Actor = {
    type: "automation",
    id: requester.id,
    displayName: "Link checker"
};

const createFact = (overrides: Partial<ReviewStepFailedFact> = {}): ReviewStepFailedFact => {
    return {
        type: "stepFailed",
        occurredOn: NOW,
        actor: AUTOMATION_ACTOR,
        change: { stepId: "legal", fromState: "inReview", toState: "failed" },
        reason: REASON,
        ...overrides
    };
};

const setup = async () => {
    const notifier = new RecordingReviewNotifier();
    const { context } = await createContextHandler({
        setup: container => {
            captureLoggedErrors(container);
            container.registerInstance(ReviewNotifierService, notifier);
        }
    });
    const handler = context.container.resolveImplementation(
        ReviewStepFailedNotifications
    ) as ReviewNotificationHandler.Interface;

    return {
        notifier,
        canHandle: (fact: ReviewFact): boolean => handler.canHandle(fact),
        handle: (review: ReviewData, fact: ReviewStepFailedFact): Promise<void> => {
            return handler.handle({ review, fact });
        }
    };
};

describe("ReviewStepFailedNotifications", () => {
    beforeEach(() => {
        loggedErrors.length = 0;
    });

    it("tells the requester the step failed, through the failed step's channels", async () => {
        const { handle, notifier } = await setup();

        await handle(createNotificationReview(), createFact());

        expect(notifier.calls).toHaveLength(1);
        const [call] = notifier.calls;
        expect(call.event).toBe("failed");
        expect(call.stepId).toBe("legal");
        expect(call.deliveries[0].recipients).toEqual([
            { id: "user-requester", displayName: "Rita Requester" }
        ]);
        expect(call.deliveries[0].message).toEqual({
            title: "Legal review failed on “Article 1”",
            body: "The automation failed. You can restart the step.",
            subject: "Step failed: Article 1 (Legal review)",
            text: "Legal review hit a technical error: The automation failed. The review is paused at this step until it is restarted.",
            linkLabel: "View review details",
            link: "reviewDetails",
            footer: "You get this e-mail because you requested this review."
        });
        expect(call.review.steps.find(step => step.id === call.stepId)?.notifications).toEqual([
            { id: LEGAL_CHANNEL }
        ]);
    });

    it("uses the channels of the step that failed", async () => {
        const { handle, notifier } = await setup();

        await handle(
            createNotificationReview(),
            createFact({
                change: { stepId: "editorial", fromState: "inReview", toState: "failed" }
            })
        );

        const [call] = notifier.calls;
        expect(call.stepId).toBe("editorial");
        expect(call.review.steps.find(step => step.id === call.stepId)?.notifications).toEqual([
            { id: EDITORIAL_CHANNEL }
        ]);
    });

    it("tells the requester even when the actor is the requester as a user", async () => {
        const { handle, notifier } = await setup();

        await handle(createNotificationReview(), createFact({ actor: requester }));

        expect(notifier.calls).toHaveLength(1);
        expect(notifier.calls[0].deliveries[0].recipients).toEqual([
            { id: "user-requester", displayName: "Rita Requester" }
        ]);
    });

    it("uses only fact.reason: nothing else of the failure reaches the message", async () => {
        const { handle, notifier } = await setup();
        const review = createNotificationReview();
        review.steps[0].comment = "SECRET stack trace at /var/task/index.js:42";
        review.steps[0].runs = [
            {
                taskId: "task-0",
                startedOn: NOW,
                finishedOn: NOW,
                outcome: "failed",
                reason: "SECRET earlier failure"
            }
        ];

        await handle(review, createFact());

        expect(JSON.stringify(notifier.calls[0].deliveries[0].message)).not.toContain("SECRET");
    });

    it("logs and returns when the step is not in the review", async () => {
        const { handle, notifier } = await setup();

        await handle(
            createNotificationReview(),
            createFact({ change: { stepId: "gone", fromState: "inReview", toState: "failed" } })
        );

        expect(notifier.calls).toEqual([]);
        expect(loggedErrors).toEqual([
            {
                message: "Could not find the step for a workflow notification.",
                fields: { reviewId: "review-1", stepId: "gone" }
            }
        ]);
    });

    it("survives a notifier that throws", async () => {
        const { handle, notifier } = await setup();
        notifier.mode = "throw";

        await expect(handle(createNotificationReview(), createFact())).resolves.toBeUndefined();

        expect(loggedErrors).toEqual([
            {
                message: HANDLER_FAILED,
                fields: { errorName: "Error", reviewId: "review-1", event: "stepFailed" }
            }
        ]);
    });

    it("handles only stepFailed facts", async () => {
        const { canHandle, handle, notifier } = await setup();
        const other = createUnhandledFact();

        expect(canHandle(other)).toBe(false);
        await handle(createNotificationReview(), other as never);

        expect(notifier.calls).toEqual([]);
    });
});
