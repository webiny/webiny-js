import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/feature/api";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { abortedTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { resetFakeTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { FailingReviewSave } from "~tests/api/__helpers/FailingReviewSave.js";
import { reviewSaveFaults } from "~tests/api/__helpers/FailingReviewSave.js";
import { FailingReviewTargetSync } from "~tests/api/__helpers/FailingReviewTargetSync.js";
import { RecordingEventPublisher } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { recordedEvents } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { workflowEventTypes } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { RecordingReviewTargetSync } from "~tests/api/__helpers/RecordingReviewTargetSync.js";
import { recordedSyncs } from "~tests/api/__helpers/RecordingReviewTargetSync.js";
import { createRunningAutomationReview } from "~tests/api/__helpers/stepRunReviews.js";
import { ARTICLE_MODEL } from "~tests/api/__helpers/fixtures.js";
import { NOW } from "~tests/api/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { createReviewStep } from "~tests/api/__helpers/fixtures.js";
import { createStartedReview } from "~tests/api/__helpers/fixtures.js";
import { createWorkflow } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";
import { toSaveData } from "~tests/api/__helpers/fixtures.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import { Review } from "~/api/domain/review/Review.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { CancelReviewUseCase } from "~/api/features/review/CancelReview/index.js";
import { OverrideReviewUseCase } from "~/api/features/review/OverrideReview/index.js";

const REVISION = "article-1#0001";

const runningReview = (): ReviewData => {
    return {
        ...toSaveData(createRunningAutomationReview("task-1")),
        id: "review-1",
        targetId: "article-1",
        targetRevisionId: REVISION
    };
};

const approvedReview = (): ReviewData => {
    const review = createStartedReview({
        id: "review-1",
        workflow: createWorkflow({ steps: [createReviewStep({ id: "legal", title: "Legal" })] })
    });
    expectOk(
        review.approve({
            stepId: "legal",
            actor: reviewer,
            actorTeamIds: [REVIEW_TEAM_ID],
            now: NOW
        })
    );
    return toSaveData(review);
};

const setup = async (extraSetup?: (container: Container) => void) => {
    const { context } = await createContextHandler({
        setup: container => {
            container.register(RecordingReviewTargetSync);
            container.registerDecorator(RecordingEventPublisher);
            container.registerDecorator(FailingReviewSave);
            extraSetup?.(container);
        }
    });
    return {
        context,
        reviews: context.container.resolve(ReviewRepository),
        override: context.container.resolve(OverrideReviewUseCase)
    };
};

const input = { model: ARTICLE_MODEL, targetRevisionId: REVISION, actor: requester };

describe("OverrideReviewUseCase", () => {
    beforeEach(() => {
        resetFakeTasks();
        recordedEvents.length = 0;
        recordedSyncs.length = 0;
        reviewSaveFaults.failNext = false;
    });

    it("moves an in-progress review to overridden, syncs system.workflow and publishes the fact", async () => {
        const { reviews, override } = await setup();
        expectOk(await reviews.create(runningReview()));
        recordedEvents.length = 0;
        recordedSyncs.length = 0;

        const result = expectOk(await override.execute(input));

        expect(result?.state).toBe("overridden");
        expect(expectOk(await reviews.get("review-1")).state).toBe("overridden");
        expect(recordedSyncs.map(sync => sync.systemWorkflow?.reviewState)).toEqual(["overridden"]);
        expect(workflowEventTypes()).toEqual(["Workflows/Review/Overridden"]);
    });

    it("returns null and saves nothing without an active review", async () => {
        const { reviews, override, context } = await setup();

        expect(expectOk(await override.execute(input))).toBeNull();

        expectOk(await reviews.create(runningReview()));
        expectOk(
            await context.container
                .resolve(CancelReviewUseCase)
                .execute({ reviewId: "review-1", actor: requester })
        );
        recordedEvents.length = 0;
        recordedSyncs.length = 0;

        expect(expectOk(await override.execute(input))).toBeNull();
        expect(recordedEvents).toEqual([]);
        expect(recordedSyncs).toEqual([]);
    });

    it("returns null and publishes no fact for approved or overridden reviews", async () => {
        const { reviews, override } = await setup();
        expectOk(await reviews.create(approvedReview()));
        recordedEvents.length = 0;
        recordedSyncs.length = 0;

        expect(expectOk(await override.execute(input))).toBeNull();
        expect(expectOk(await reviews.get("review-1")).state).toBe("approved");

        const overridden = Review.fromData(runningReview());
        expectOk(overridden.override({ actor: requester, now: NOW }));
        expectOk(await reviews.update(toSaveData(overridden)));
        recordedEvents.length = 0;
        recordedSyncs.length = 0;

        expect(expectOk(await override.execute(input))).toBeNull();
        expect(expectOk(await reviews.get("review-1")).state).toBe("overridden");
        expect(recordedEvents).toEqual([]);
        expect(recordedSyncs).toEqual([]);
        expect(abortedTasks).toEqual([]);
    });

    it("aborts the running step task once the override is saved, also when only the sync failed", async () => {
        const first = await setup();
        expectOk(await first.reviews.create(runningReview()));

        expectOk(await first.override.execute(input));

        expect(abortedTasks).toEqual([
            { id: "task-1", message: "The review was force published." }
        ]);

        resetFakeTasks();
        const second = await setup(container => {
            container.register(FailingReviewTargetSync);
        });
        const secondRevision = "article-2#0001";
        expectOk(
            await second.reviews.create({
                ...runningReview(),
                id: "review-2",
                targetId: "article-2",
                targetRevisionId: secondRevision
            })
        );

        const result = await second.override.execute({
            ...input,
            targetRevisionId: secondRevision
        });

        expect(result.error?.code).toBe("Workflows/Review/TargetSync");
        expect(abortedTasks).toEqual([
            { id: "task-1", message: "The review was force published." }
        ]);
    });

    it("aborts nothing when the save fails", async () => {
        const { reviews, override } = await setup();
        expectOk(await reviews.create(runningReview()));
        reviewSaveFaults.failNext = true;

        const result = await override.execute(input);

        expect(result.error?.code).toBe("Workflows/Review/PersistenceError");
        expect(abortedTasks).toEqual([]);
        expect(expectOk(await reviews.get("review-1")).state).toBe("inProgress");
    });
});
