import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Container } from "@webiny/feature/api";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { ARTICLE_MODEL } from "~tests/api/__helpers/fixtures.js";
import { createRequestedReview } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { NOW } from "~tests/api/__helpers/fixtures.js";
import { poolOutcomeRecord } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { RecordingEventPublisher } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { recordedEvents } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { workflowEventTypes } from "~tests/api/__helpers/RecordingEventPublisher.js";
import { RecordingReviewTargetSync } from "~tests/api/__helpers/RecordingReviewTargetSync.js";
import { recordedSyncs } from "~tests/api/__helpers/RecordingReviewTargetSync.js";
import { FailingReviewTargetSync } from "~tests/api/__helpers/FailingReviewTargetSync.js";
import { TARGET_SYNC_FAILURE } from "~tests/api/__helpers/FailingReviewTargetSync.js";
import { ThrowingReviewTargetSync } from "~tests/api/__helpers/ThrowingReviewTargetSync.js";
import { TARGET_SYNC_THROW } from "~tests/api/__helpers/ThrowingReviewTargetSync.js";
import { createScopedReviewTargetSync } from "~tests/api/__helpers/ScopedReviewTargetSync.js";
import { captureLoggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { loggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { FailingReviewSave } from "~tests/api/__helpers/FailingReviewSave.js";
import { reviewSaveFaults } from "~tests/api/__helpers/FailingReviewSave.js";
import { fakeTaskFaults } from "~tests/api/__helpers/FakeTaskService.js";
import { resetFakeTasks } from "~tests/api/__helpers/FakeTaskService.js";
import { RecordingReviewNotificationTaskTrigger } from "~tests/api/__helpers/RecordingReviewNotificationTaskTrigger.js";
import { callLog } from "~tests/api/__helpers/callLog.js";
import { Review } from "~/api/domain/review/Review.js";
import type { ReviewTargetSyncError } from "~/api/domain/review/errors.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { ReviewNotificationTaskTrigger } from "~/api/features/notifications/ReviewNotificationTaskTrigger/index.js";
import { ReviewSaver } from "~/api/features/review/ReviewSaver/abstractions.js";
import { ReviewTargetSync } from "~/api/features/review/ReviewTargetSync/index.js";
import { ReviewTargetLoader } from "~/api/features/review/ReviewTargetLoader/index.js";
import { StepAssignmentResolver } from "~/api/features/review/StepAssignmentResolver/index.js";
import type { ReviewStepReachedEvent } from "~/api/features/review/ReviewStepReacher/events.js";

const LATER = "2026-10-09T11:00:00.000Z";

const createRecordingContext = async () => {
    recordedEvents.length = 0;
    recordedSyncs.length = 0;
    const { context } = await createContextHandler({
        setup: container => {
            container.register(RecordingReviewTargetSync);
            container.registerDecorator(RecordingEventPublisher);
        }
    });
    return context;
};

describe("ReviewSaver", () => {
    it("persists the review, syncs system.workflow, then publishes one event per fact", async () => {
        const context = await createRecordingContext();
        const review = createRequestedReview();

        const result = await context.container.resolve(ReviewSaver).save(review);

        expect(result.isOk()).toBe(true);
        expect(result.value).toMatchObject({
            currentStepId: "legal",
            currentStepState: "awaiting",
            currentCandidateTeamIds: [REVIEW_TEAM_ID],
            lastChangedOn: NOW
        });
        const stored = await context.container.resolve(ReviewRepository).get(review.id);
        expect(stored.value).toEqual(result.value);
        expect(recordedSyncs).toEqual([
            {
                review: result.value,
                systemWorkflow: {
                    workflowId: "workflow-1",
                    reviewState: "inProgress",
                    stepId: "legal",
                    stepName: "Legal review",
                    stepState: "awaiting"
                }
            }
        ]);
        expect(workflowEventTypes()).toEqual([
            "Workflows/Review/Requested",
            "Workflows/Review/StepReached"
        ]);
        const reached = recordedEvents.find(
            event => event.eventType === "Workflows/Review/StepReached"
        ) as ReviewStepReachedEvent;
        expect(reached.payload.review).toEqual(result.value);
        expect(reached.payload.fact).toEqual({
            type: "stepReached",
            occurredOn: NOW,
            actor: requester,
            owner: null,
            change: { stepId: "legal", fromState: "pending", toState: "awaiting" },
            assignment: { source: "pool" },
            taskId: null,
            records: [poolOutcomeRecord()]
        });
    });

    it("hands null to the target sync after cancel", async () => {
        const context = await createRecordingContext();
        const saver = context.container.resolve(ReviewSaver);
        const saved = expectOk(await saver.save(createRequestedReview()));
        recordedSyncs.length = 0;
        recordedEvents.length = 0;
        const review = Review.fromData(saved);
        expectOk(review.cancel({ actor: requester, now: LATER }));

        const result = await saver.save(review);

        expect(result.value).toMatchObject({
            state: "cancelled",
            isActive: false,
            currentStepId: null,
            lastChangedOn: LATER
        });
        expect(recordedSyncs.map(sync => sync.systemWorkflow)).toEqual([null]);
        expect(workflowEventTypes()).toEqual(["Workflows/Review/Cancelled"]);
    });

    it("syncs before it publishes the first event", async () => {
        callLog.length = 0;
        const context = await createRecordingContext();

        expectOk(await context.container.resolve(ReviewSaver).save(createRequestedReview()));

        const ownCalls = callLog.filter(
            call => call === "sync" || call.startsWith("event:Workflows/")
        );
        expect(ownCalls).toEqual([
            "sync",
            "event:Workflows/Review/Requested",
            "event:Workflows/Review/StepReached"
        ]);
    });

    it("calls only the sync whose canSync matches the review model", async () => {
        callLog.length = 0;
        const { context } = await createContextHandler({
            setup: container => {
                container.register(createScopedReviewTargetSync("article", ARTICLE_MODEL));
                container.register(createScopedReviewTargetSync("page", "wb.page"));
            }
        });

        expectOk(await context.container.resolve(ReviewSaver).save(createRequestedReview()));

        expect(callLog).toEqual(["sync:article"]);
    });

    it("calls the last registered sync when several match the model", async () => {
        callLog.length = 0;
        const { context } = await createContextHandler({
            setup: container => {
                container.register(createScopedReviewTargetSync("first", ARTICLE_MODEL));
                container.register(createScopedReviewTargetSync("second", ARTICLE_MODEL));
            }
        });

        expectOk(await context.container.resolve(ReviewSaver).save(createRequestedReview()));

        expect(callLog).toEqual(["sync:second"]);
    });

    it("saves and publishes events when no sync matches the model", async () => {
        recordedEvents.length = 0;
        const { context } = await createContextHandler({
            setup: container => {
                container.register(createScopedReviewTargetSync("page", "wb.page"));
                container.registerDecorator(RecordingEventPublisher);
            }
        });

        const result = await context.container.resolve(ReviewSaver).save(createRequestedReview());

        expect(result.isOk()).toBe(true);
        expect(workflowEventTypes()).toEqual([
            "Workflows/Review/Requested",
            "Workflows/Review/StepReached"
        ]);
    });

    it("turns a throwing target sync into a target sync error and still publishes events", async () => {
        recordedEvents.length = 0;
        const { context } = await createContextHandler({
            setup: container => {
                container.register(ThrowingReviewTargetSync);
                container.registerDecorator(RecordingEventPublisher);
            }
        });
        const review = createRequestedReview();

        const result = await context.container.resolve(ReviewSaver).save(review);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/TargetSync");
        expect(result.error.message).toBe("The review was saved, but updating its content failed.");
        expect(result.error.message).not.toContain(TARGET_SYNC_THROW);
        expect((result.error as ReviewTargetSyncError).source.message).toBe(TARGET_SYNC_THROW);
        expect(JSON.stringify(result.error)).not.toContain(TARGET_SYNC_THROW);
        const stored = expectOk(await context.container.resolve(ReviewRepository).get(review.id));
        expect(result.error.data).toEqual({ review: stored, cause: { code: undefined } });
        expect(workflowEventTypes()).toEqual([
            "Workflows/Review/Requested",
            "Workflows/Review/StepReached"
        ]);
    });

    it("keeps the review saved and publishes events when the target sync fails", async () => {
        recordedEvents.length = 0;
        recordedSyncs.length = 0;
        const { context } = await createContextHandler({
            setup: container => {
                container.register(RecordingReviewTargetSync);
                container.register(FailingReviewTargetSync);
                container.registerDecorator(RecordingEventPublisher);
            }
        });
        const review = createRequestedReview();

        const result = await context.container.resolve(ReviewSaver).save(review);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/TargetSync");
        expect(result.error.message).toBe("The review was saved, but updating its content failed.");
        expect((result.error as ReviewTargetSyncError).source.message).toBe(TARGET_SYNC_FAILURE);
        const stored = expectOk(await context.container.resolve(ReviewRepository).get(review.id));
        expect(result.error.data).toEqual({ review: stored, cause: { code: undefined } });
        expect(stored).toMatchObject({ currentStepId: "legal", currentStepState: "awaiting" });
        expect(recordedSyncs).toHaveLength(1);
        expect(workflowEventTypes()).toEqual([
            "Workflows/Review/Requested",
            "Workflows/Review/StepReached"
        ]);
    });
});

describe("Review lifecycle defaults", () => {
    it("ships no target sync, no target loaders and the routing resolver", async () => {
        const { context } = await createContextHandler();
        const review = createRequestedReview({
            picks: [{ stepId: "legal", userId: "user-picked" }]
        }).toData();

        expect(context.container.resolveAll(ReviewTargetSync)).toEqual([]);
        expect(context.container.resolveAll(ReviewTargetLoader)).toEqual([]);

        const resolution = await context.container
            .resolve(StepAssignmentResolver)
            .resolve({ review, step: review.steps[0], now: new Date(NOW) });

        expect(resolution).toEqual({
            owner: null,
            candidateTeamIds: [REVIEW_TEAM_ID],
            assignment: { source: "pool" },
            records: [
                {
                    kind: "skip",
                    userId: "user-picked",
                    source: "picked",
                    ruleId: null,
                    by: null,
                    reason: "Not a member of the step's teams."
                },
                poolOutcomeRecord()
            ]
        });
    });
});

describe("ReviewSaver hands the notifications to the queue", () => {
    beforeEach(() => {
        callLog.length = 0;
        recordedEvents.length = 0;
        recordedSyncs.length = 0;
        loggedErrors.length = 0;
        reviewSaveFaults.failNext = false;
        resetFakeTasks();
    });

    const createTriggerContext = async (register?: (container: Container) => void) => {
        const trigger = new RecordingReviewNotificationTaskTrigger();
        const { context } = await createContextHandler({
            setup: container => {
                captureLoggedErrors(container);
                container.registerInstance(ReviewNotificationTaskTrigger, trigger);
                container.registerDecorator(RecordingEventPublisher);
                container.registerDecorator(FailingReviewSave);
                register?.(container);
            }
        });
        return { context, trigger };
    };

    it("triggers once per save with the review and its facts, after the sync and before the first event", async () => {
        const { context, trigger } = await createTriggerContext(container => {
            container.register(RecordingReviewTargetSync);
        });

        const saved = expectOk(
            await context.container.resolve(ReviewSaver).save(createRequestedReview())
        );

        expect(trigger.calls).toHaveLength(1);
        expect(trigger.calls[0].items).toHaveLength(1);
        expect(trigger.calls[0].items[0].review).toEqual(saved);
        expect(trigger.calls[0].items[0].facts.map(fact => fact.type)).toEqual([
            "requested",
            "stepReached"
        ]);
        const ownCalls = callLog.filter(
            call => call === "sync" || call === "notify" || call.startsWith("event:Workflows/")
        );
        expect(ownCalls).toEqual([
            "sync",
            "notify",
            "event:Workflows/Review/Requested",
            "event:Workflows/Review/StepReached"
        ]);
    });

    it("does not trigger when the save fails", async () => {
        const { context, trigger } = await createTriggerContext();
        reviewSaveFaults.failNext = true;

        const result = await context.container.resolve(ReviewSaver).save(createRequestedReview());

        expect(result.isFail()).toBe(true);
        expect(trigger.calls).toEqual([]);
    });

    it("still triggers when the target sync fails", async () => {
        const { context, trigger } = await createTriggerContext(container => {
            container.register(FailingReviewTargetSync);
        });

        const result = await context.container.resolve(ReviewSaver).save(createRequestedReview());

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/TargetSync");
        expect(trigger.calls).toHaveLength(1);
    });

    it.each(["fail", "throw"] as const)(
        "keeps the save successful and logs it when starting the task %ss",
        async fault => {
            const { context } = await createContextHandler({
                notificationTasks: "queued",
                setup: container => {
                    captureLoggedErrors(container);
                }
            });
            fakeTaskFaults.trigger = fault;

            const result = await context.container
                .resolve(ReviewSaver)
                .save(createRequestedReview());

            expect(result.isOk()).toBe(true);
            expect(loggedErrors.map(entry => entry.message)).toEqual([
                "Could not start the review notifications task."
            ]);
        }
    );
});
