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
import { createUnhandledFact } from "~tests/api/__helpers/fixtures.js";
import { NOW } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";
import type { ReviewApprovedFact } from "~/api/domain/review/facts.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/index.js";
import { ReviewApprovedNotifications } from "~/api/features/notifications/handlers/ReviewApprovedNotifications.js";

const HANDLER_FAILED = "A workflow notification handler failed.";

const AI_ACTOR: Actor = { type: "ai", id: requester.id, displayName: "AI check" };

const createFact = (overrides: Partial<ReviewApprovedFact> = {}): ReviewApprovedFact => {
    return { type: "approved", occurredOn: NOW, actor: reviewer, ...overrides };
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
        ReviewApprovedNotifications
    ) as ReviewNotificationHandler.Interface;

    return {
        notifier,
        canHandle: (fact: ReviewFact): boolean => handler.canHandle(fact),
        handle: (review: ReviewData, fact: ReviewApprovedFact): Promise<void> => {
            return handler.handle({ review, fact });
        }
    };
};

describe("ReviewApprovedNotifications", () => {
    beforeEach(() => {
        loggedErrors.length = 0;
    });

    it("tells the requester the review is approved, through the channels of the last step", async () => {
        const { handle, notifier } = await setup();

        await handle(createNotificationReview(), createFact());

        expect(notifier.calls).toHaveLength(1);
        const [call] = notifier.calls;
        expect(call.event).toBe("approved");
        expect(call.stepId).toBe("editorial");
        expect(call.deliveries[0].recipients).toEqual([
            { id: "user-requester", displayName: "Rita Requester" }
        ]);
        expect(call.deliveries[0].message).toEqual({
            title: "“Article 1” was approved",
            body: "All steps approved. It’s ready to publish.",
            subject: "Approved: Article 1",
            text: "Every step approved this revision. It’s ready to publish.",
            linkLabel: "Open content",
            link: "content",
            footer: "You get this e-mail because you requested this review."
        });
        expect(call.review.steps.find(step => step.id === call.stepId)?.notifications).toEqual([
            { id: EDITORIAL_CHANNEL }
        ]);
    });

    it("tells the requester when an AI or an automation approved", async () => {
        const { handle, notifier } = await setup();

        await handle(createNotificationReview(), createFact({ actor: AI_ACTOR }));

        expect(notifier.calls).toHaveLength(1);
        expect(notifier.calls[0].deliveries[0].recipients).toEqual([
            { id: "user-requester", displayName: "Rita Requester" }
        ]);
    });

    it("does not tell a user who approves as the requester", async () => {
        const { handle, notifier } = await setup();

        await handle(createNotificationReview(), createFact({ actor: requester }));

        expect(notifier.calls).toEqual([]);
    });

    it("logs and returns when the review has no step", async () => {
        const { handle, notifier } = await setup();
        const review = createNotificationReview();
        review.steps = [];

        await handle(review, createFact());

        expect(notifier.calls).toEqual([]);
        expect(loggedErrors).toEqual([
            {
                message: "Could not find the step for a workflow notification.",
                fields: { reviewId: "review-1", stepId: null }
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
                fields: { errorName: "Error", reviewId: "review-1", event: "approved" }
            }
        ]);
    });

    it("handles only approved facts", async () => {
        const { canHandle, handle, notifier } = await setup();
        const other = createUnhandledFact();

        expect(canHandle(other)).toBe(false);
        await handle(createNotificationReview(), other as never);

        expect(notifier.calls).toEqual([]);
    });
});
