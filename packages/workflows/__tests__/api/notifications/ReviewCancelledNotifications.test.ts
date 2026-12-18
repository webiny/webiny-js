import { ReviewActiveOnTrashError } from "~/api/domain/review/errors.js";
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
import { otherReviewer } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";
import type { ReviewCancelledFact } from "~/api/domain/review/facts.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewNotifierService } from "~/api/features/notifications/ReviewNotifierService/index.js";
import { ReviewCancelledNotifications } from "~/api/features/notifications/handlers/ReviewCancelledNotifications.js";

const HANDLER_FAILED = "A workflow notification handler failed.";

const AI_OWNER: Actor = { type: "ai", id: requester.id, displayName: "AI check" };

const createFact = (overrides: Partial<ReviewCancelledFact> = {}): ReviewCancelledFact => {
    return {
        type: "cancelled",
        occurredOn: NOW,
        actor: requester,
        stepId: "legal",
        stepState: "inReview",
        reason: null,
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
        ReviewCancelledNotifications
    ) as ReviewNotificationHandler.Interface;

    return {
        notifier,
        canHandle: (fact: ReviewFact): boolean => handler.canHandle(fact),
        handle: (review: ReviewData, fact: ReviewCancelledFact): Promise<void> => {
            return handler.handle({ review, fact });
        }
    };
};

const createReviewOnEditorial = (): ReviewData => {
    const review = createNotificationReview();
    review.steps[0].state = "approved";
    review.steps[1].state = "inReview";
    review.steps[1].owner = otherReviewer;
    review.currentStepId = "editorial";
    review.currentStepState = "inReview";
    return review;
};

describe("ReviewCancelledNotifications", () => {
    beforeEach(() => {
        loggedErrors.length = 0;
    });

    it("tells the owner of the step the review was on, through that step's channels", async () => {
        const { handle, notifier } = await setup();

        await handle(createNotificationReview(), createFact());

        expect(notifier.calls).toHaveLength(1);
        const [call] = notifier.calls;
        expect(call.event).toBe("cancelled");
        expect(call.stepId).toBe("legal");
        expect(call.deliveries[0].recipients).toEqual([
            { id: "user-reviewer", displayName: "Rob Reviewer" }
        ]);
        expect(call.deliveries[0].message).toEqual({
            title: "The review of “Article 1” was cancelled",
            body: "Cancelled by Rita Requester. You no longer need to review Legal review.",
            subject: "Review cancelled: Article 1",
            text: "Rita Requester cancelled this review. You don’t need to review Legal review any more.",
            linkLabel: "Open content",
            link: "content",
            footer: "You get this e-mail because you owned this step."
        });
        expect(call.review.steps.find(step => step.id === call.stepId)?.notifications).toEqual([
            { id: LEGAL_CHANNEL }
        ]);
    });

    it("reads the owner from the step and uses the step's channels when the review was on the second step", async () => {
        const { handle, notifier } = await setup();

        await handle(createReviewOnEditorial(), createFact({ stepId: "editorial" }));

        const [call] = notifier.calls;
        expect(call.stepId).toBe("editorial");
        expect(call.deliveries[0].recipients).toEqual([
            { id: "user-other-reviewer", displayName: "Olga Reviewer" }
        ]);
        expect(call.deliveries[0].message.body).toBe(
            "Cancelled by Rita Requester. You no longer need to review Editorial review."
        );
        expect(call.review.steps.find(step => step.id === call.stepId)?.notifications).toEqual([
            { id: EDITORIAL_CHANNEL }
        ]);
    });

    it("does not read the owner from review.currentOwnerId", async () => {
        const { handle, notifier } = await setup();
        const review = createNotificationReview();
        review.currentOwnerId = "user-someone-else";

        await handle(review, createFact());

        expect(notifier.calls[0].deliveries[0].recipients).toEqual([
            { id: "user-reviewer", displayName: "Rob Reviewer" }
        ]);
    });

    it.each(["awaiting", "approved"] as const)(
        "tells nobody when the step was %s, even though it has a user owner",
        async stepState => {
            const { handle, notifier } = await setup();
            const review = createNotificationReview();
            review.steps[0].state = stepState;

            await handle(review, createFact({ stepState }));

            expect(notifier.calls).toEqual([]);
        }
    );

    it("tells nobody when the cancel names no step", async () => {
        const { handle, notifier } = await setup();

        await handle(createNotificationReview(), createFact({ stepId: null, stepState: null }));

        expect(notifier.calls).toEqual([]);
        expect(loggedErrors).toEqual([]);
    });

    it("tells nobody when the owner is an AI or an automation", async () => {
        const { handle, notifier } = await setup();
        const review = createNotificationReview();
        review.steps[0].owner = AI_OWNER;

        await handle(review, createFact());

        expect(notifier.calls).toEqual([]);
    });

    it("does not tell an owner who cancels their own review", async () => {
        const { handle, notifier } = await setup();

        await handle(createNotificationReview(), createFact({ actor: reviewer }));

        expect(notifier.calls).toEqual([]);
    });

    it("names a canceller with a blank display name `A user`", async () => {
        const { handle, notifier } = await setup();

        await handle(
            createNotificationReview(),
            createFact({ actor: { ...requester, displayName: "" } })
        );

        expect(notifier.calls[0].deliveries[0].message.body).toBe(
            "Cancelled by A user. You no longer need to review Legal review."
        );
    });

    it("uses the trash text when the content was trashed", async () => {
        const { handle, notifier } = await setup();

        await handle(
            createNotificationReview(),
            createFact({ reason: ReviewActiveOnTrashError.CANCEL_REASON_TRASHED })
        );

        expect(notifier.calls[0].deliveries[0].message).toEqual({
            title: "The review of “Article 1” was cancelled",
            body: "The content was moved to the trash. You no longer need to review Legal review.",
            subject: "Review cancelled: Article 1",
            text: "The content was moved to the trash, so this review was cancelled. You don’t need to review Legal review any more.",
            linkLabel: "Open content",
            link: "content",
            footer: "You get this e-mail because you owned this step."
        });
    });

    it("uses the delete text when the content was deleted", async () => {
        const { handle, notifier } = await setup();

        await handle(
            createNotificationReview(),
            createFact({ reason: ReviewActiveOnTrashError.CANCEL_REASON_DELETED })
        );

        expect(notifier.calls[0].deliveries[0].message.body).toBe(
            "The content was deleted. You no longer need to review Legal review."
        );
    });

    it("never prints an unknown cancel reason", async () => {
        const { handle, notifier } = await setup();

        await handle(createNotificationReview(), createFact({ reason: "SECRET internal reason" }));

        expect(notifier.calls[0].deliveries[0].message.body).toBe(
            "Cancelled by Rita Requester. You no longer need to review Legal review."
        );
        expect(JSON.stringify(notifier.calls[0].deliveries[0].message)).not.toContain("SECRET");
    });

    it("logs and returns when the cancelled step is not in the review", async () => {
        const { handle, notifier } = await setup();

        await handle(createNotificationReview(), createFact({ stepId: "gone" }));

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
                fields: { errorName: "Error", reviewId: "review-1", event: "cancelled" }
            }
        ]);
    });

    it("handles only cancelled facts", async () => {
        const { canHandle, handle, notifier } = await setup();
        const other = createUnhandledFact();

        expect(canHandle(other)).toBe(false);
        await handle(createNotificationReview(), other as never);

        expect(notifier.calls).toEqual([]);
    });
});
