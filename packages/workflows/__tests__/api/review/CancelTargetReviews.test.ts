import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { ARTICLE_MODEL } from "~tests/api/__helpers/fixtures.js";
import { createRequestedReview } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { otherReviewer } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { toSaveData } from "~tests/api/__helpers/fixtures.js";
import { RecordingEventPublisher } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { recordedEvents } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { RecordingReviewNotificationTaskTrigger } from "~tests/api/__helpers/RecordingReviewNotificationTaskTrigger.js";
import { ReviewNotificationTaskTrigger } from "~/api/features/notifications/ReviewNotificationTaskTrigger/index.js";
import { CancelTargetReviewsUseCase } from "~/api/features/review/CancelTargetReviews/index.js";

const LATER = "2026-10-09T11:00:00.000Z";

const createTargetReviews = async () => {
    recordedEvents.length = 0;
    const trigger = new RecordingReviewNotificationTaskTrigger();
    const { context } = await createContextHandler({
        setup: container => {
            container.registerDecorator(RecordingEventPublisher);
            container.registerInstance(ReviewNotificationTaskTrigger, trigger);
        }
    });
    const repository = context.container.resolve(ReviewRepository);

    expectOk(await repository.create(toSaveData(createRequestedReview({ id: "review-1" }))));
    expectOk(
        await repository.create(
            toSaveData(
                createRequestedReview({ id: "review-2", targetRevisionId: "article-1#0002" })
            )
        )
    );
    const cancelled = createRequestedReview({ id: "review-3", targetRevisionId: "article-1#0003" });
    expectOk(cancelled.cancel({ actor: requester, now: LATER }));
    expectOk(await repository.create(toSaveData(cancelled)));
    expectOk(
        await repository.create(
            toSaveData(
                createRequestedReview({ id: "review-4", targetRevisionId: "article-2#0001" })
            )
        )
    );
    recordedEvents.length = 0;

    return {
        repository,
        trigger,
        cancelTargetReviews: context.container.resolve(CancelTargetReviewsUseCase)
    };
};

describe("CancelTargetReviewsUseCase", () => {
    it("cancels every in-progress review of a target as the actor, with the reason", async () => {
        const { repository, cancelTargetReviews } = await createTargetReviews();

        const listed = expectOk(
            await repository.listByTarget({ model: ARTICLE_MODEL, targetId: "article-1" })
        );

        const cancelled = expectOk(
            await cancelTargetReviews.execute({
                reviews: listed,
                actor: otherReviewer,
                reason: "content trashed"
            })
        );

        expect(listed.map(review => review.id).sort()).toEqual([
            "review-1",
            "review-2",
            "review-3"
        ]);
        expect(cancelled.map(review => review.id).sort()).toEqual(["review-1", "review-2"]);
        expect(cancelled.every(review => review.state === "cancelled")).toBe(true);
        expect(expectOk(await repository.get("review-4")).state).toBe("inProgress");
        const facts = recordedEvents
            .filter(event => event.eventType === "Workflows/Review/Cancelled")
            .map(event => event.payload.fact);
        expect(facts).toHaveLength(2);
        expect(facts[0]).toMatchObject({ actor: otherReviewer, reason: "content trashed" });
    });

    it("starts one notification task for all the cancelled reviews", async () => {
        const { repository, trigger, cancelTargetReviews } = await createTargetReviews();
        const listed = expectOk(
            await repository.listByTarget({ model: ARTICLE_MODEL, targetId: "article-1" })
        );

        expectOk(
            await cancelTargetReviews.execute({
                reviews: listed,
                actor: otherReviewer,
                reason: "content trashed"
            })
        );

        expect(trigger.calls).toHaveLength(1);
        expect(trigger.calls[0].items.map(item => item.review.id).sort()).toEqual([
            "review-1",
            "review-2"
        ]);
        expect(trigger.calls[0].items.every(item => item.facts[0].type === "cancelled")).toBe(true);
    });

    it("cancels only the reviews it is given", async () => {
        const { repository, cancelTargetReviews } = await createTargetReviews();
        const review2 = expectOk(await repository.get("review-2"));

        const cancelled = expectOk(
            await cancelTargetReviews.execute({
                reviews: [review2],
                actor: otherReviewer,
                reason: "content deleted"
            })
        );

        expect(cancelled.map(review => review.id)).toEqual(["review-2"]);
        expect(expectOk(await repository.get("review-1")).state).toBe("inProgress");
    });

    it("cancels nothing without an in-progress review", async () => {
        const { repository, cancelTargetReviews } = await createTargetReviews();
        const review3 = expectOk(await repository.get("review-3"));

        const none = expectOk(
            await cancelTargetReviews.execute({
                reviews: [],
                actor: otherReviewer,
                reason: "content trashed"
            })
        );
        const finished = expectOk(
            await cancelTargetReviews.execute({
                reviews: [review3],
                actor: otherReviewer,
                reason: "content trashed"
            })
        );

        expect(none).toEqual([]);
        expect(finished).toEqual([]);
        expect(recordedEvents).toEqual([]);
    });
});
