import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { type TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { createContextHandler } from "~tests/api/__helpers/handler.js";
import { captureLoggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { loggedErrors } from "~tests/api/__helpers/CapturingLogger.js";
import { createFakeTaskController } from "~tests/api/__helpers/FakeTaskController.js";
import { recordingDeleteTask } from "~tests/api/__helpers/RecordingDeleteTask.js";
import { type HandledFact } from "~tests/api/__helpers/ScriptedReviewNotificationHandler.js";
import { ScriptedReviewNotificationHandler } from "~tests/api/__helpers/ScriptedReviewNotificationHandler.js";
import { createNotificationReview } from "~tests/api/__helpers/notificationReviews.js";
import { NOW } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import { ReviewNotificationHandler } from "~/api/features/notifications/ReviewNotificationHandler/index.js";
import { ReviewNotificationsTaskDefinition } from "~/api/features/notifications/ReviewNotificationsTask/index.js";
import { ReviewNotificationsTaskHandler } from "~/api/features/notifications/ReviewNotificationsTask/index.js";
import { type ReviewNotificationsTaskInput } from "~/api/features/notifications/ReviewNotificationsTask/index.js";
import { type ReviewNotificationsTaskOutput } from "~/api/features/notifications/ReviewNotificationsTask/index.js";
import { REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID } from "~/api/features/notifications/shared/constants.js";
import { REVIEW_NOTIFICATIONS_TASK_MAX_ITERATIONS } from "~/api/features/notifications/shared/constants.js";
import { REVIEW_NOTIFICATIONS_TIMEOUT_ERROR_CODE } from "~/api/features/notifications/shared/constants.js";
import { REVIEW_NOTIFICATIONS_TIMEOUT_MARGIN_SECONDS } from "~/api/features/notifications/shared/constants.js";

type Handler = TaskHandler.Interface<ReviewNotificationsTaskInput, ReviewNotificationsTaskOutput>;

const createFact = (stepId: string): ReviewFact => {
    return {
        type: "overridden",
        occurredOn: NOW,
        actor: requester,
        stepId,
        fromStepState: "inReview"
    };
};

const createReview = (id: string): ReviewData => {
    return { ...createNotificationReview(), id };
};

const createInput = (): ReviewNotificationsTaskInput => {
    return {
        items: [
            { review: createReview("review-1"), facts: [createFact("a"), createFact("b")] },
            { review: createReview("review-2"), facts: [createFact("c")] }
        ]
    };
};

const setup = async () => {
    const log: HandledFact[] = [];
    const { context } = await createContextHandler({
        setup: container => {
            captureLoggedErrors(container);
            container.registerInstance(
                ReviewNotificationHandler,
                new ScriptedReviewNotificationHandler("first", log)
            );
            container.registerInstance(
                ReviewNotificationHandler,
                new ScriptedReviewNotificationHandler("second", log)
            );
        }
    });
    const handler = context.container.resolveImplementation(
        ReviewNotificationsTaskHandler
    ) as Handler;
    const definition = context.container.resolveImplementation(ReviewNotificationsTaskDefinition);
    return { log, handler, definition, context };
};

describe("ReviewNotificationsTask", () => {
    beforeEach(() => {
        loggedErrors.length = 0;
        recordingDeleteTask.reset();
    });

    it("is a private task of at most 10 iterations without self cleanup or database logs", async () => {
        const { definition } = await setup();

        expect(definition.id).toBe(REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID);
        expect(definition.id).toBe("workflowsReviewNotifications");
        expect(definition.isPrivate).toBe(true);
        expect(definition.maxIterations).toBe(10);
        expect(definition.databaseLogs).toBe(false);
        expect(definition.selfCleanup).toBeUndefined();
    });

    it("registers the definition", async () => {
        const { context } = await setup();

        const ids = context.container.resolveAll(TaskDefinition).map(item => item.id);

        expect(ids).toContain(REVIEW_NOTIFICATIONS_TASK_DEFINITION_ID);
    });

    it("hands every handler every fact, facts in order, items in order, handlers in registration order", async () => {
        const { handler, definition, log } = await setup();
        const input = createInput();
        const { controller } = createFakeTaskController({ input });

        const result = await handler.run({ input, controller, definition });

        expect(result.status).toBe(TaskResultStatus.DONE);
        expect(log).toEqual([
            { handler: "first", reviewId: "review-1", stepId: "a" },
            { handler: "second", reviewId: "review-1", stepId: "a" },
            { handler: "first", reviewId: "review-1", stepId: "b" },
            { handler: "second", reviewId: "review-1", stepId: "b" },
            { handler: "first", reviewId: "review-2", stepId: "c" },
            { handler: "second", reviewId: "review-2", stepId: "c" }
        ]);
    });

    it("calls no handler for a fact it cannot handle", async () => {
        const { handler, definition, log } = await setup();
        const input: ReviewNotificationsTaskInput = {
            items: [
                {
                    review: createReview("review-1"),
                    facts: [
                        {
                            type: "cancelled",
                            occurredOn: NOW,
                            actor: requester,
                            change: { stepId: "a", fromState: "inReview", toState: "cancelled" }
                        } as unknown as ReviewFact
                    ]
                }
            ]
        };
        const { controller } = createFakeTaskController({ input });

        await handler.run({ input, controller, definition });

        expect(log).toEqual([]);
    });

    it("logs a throwing handler by code and name only and still runs the rest", async () => {
        const log: HandledFact[] = [];
        const { context } = await createContextHandler({
            setup: container => {
                captureLoggedErrors(container);
                container.registerInstance(
                    ReviewNotificationHandler,
                    new ScriptedReviewNotificationHandler("broken", log, true)
                );
                container.registerInstance(
                    ReviewNotificationHandler,
                    new ScriptedReviewNotificationHandler("healthy", log)
                );
            }
        });
        const handler = context.container.resolveImplementation(
            ReviewNotificationsTaskHandler
        ) as Handler;
        const definition = context.container.resolveImplementation(
            ReviewNotificationsTaskDefinition
        );
        const input = createInput();
        const { controller } = createFakeTaskController({ input });

        const result = await handler.run({ input, controller, definition });

        expect(result.status).toBe(TaskResultStatus.DONE);
        expect(log.map(entry => entry.handler)).toEqual([
            "broken",
            "healthy",
            "broken",
            "healthy",
            "broken",
            "healthy"
        ]);
        expect(loggedErrors).toHaveLength(3);
        expect(loggedErrors[0]).toEqual({
            message: "A workflow notification handler failed.",
            fields: { errorName: "Error", reviewId: "review-1", event: "overridden" }
        });
    });

    it("writes the cursor before it handles each fact", async () => {
        const { handler, definition, log } = await setup();
        const input = createInput();
        const { controller, outputUpdates } = createFakeTaskController({ input });

        await handler.run({ input, controller, definition });

        expect(outputUpdates).toEqual([
            { nextItem: 0, nextFact: 1 },
            { nextItem: 0, nextFact: 2 },
            { nextItem: 1, nextFact: 1 }
        ]);
        expect(log).toHaveLength(6);
    });

    it("continues with the input unchanged when the time is short, after at least one fact", async () => {
        const { handler, definition, log } = await setup();
        const input = createInput();
        const margins: (number | undefined)[] = [];
        const { controller, outputUpdates } = createFakeTaskController({
            input,
            isCloseToTimeout: seconds => {
                margins.push(seconds);
                return true;
            }
        });

        const result = await handler.run({ input, controller, definition });

        expect(result).toEqual({ status: TaskResultStatus.CONTINUE, input, wait: undefined });
        expect(margins[0]).toBe(REVIEW_NOTIFICATIONS_TIMEOUT_MARGIN_SECONDS);
        expect(REVIEW_NOTIFICATIONS_TIMEOUT_MARGIN_SECONDS).toBe(120);
        expect(log.map(entry => entry.stepId)).toEqual(["a", "a"]);
        expect(outputUpdates).toEqual([{ nextItem: 0, nextFact: 1 }]);
    });

    it("resumes at the cursor and skips the facts already handled", async () => {
        const { handler, definition, log } = await setup();
        const input = createInput();
        const { controller } = createFakeTaskController({
            input,
            iterations: 2,
            output: { nextItem: 0, nextFact: 1 }
        });

        const result = await handler.run({ input, controller, definition });

        expect(result.status).toBe(TaskResultStatus.DONE);
        expect(log.map(entry => entry.stepId)).toEqual(["b", "b", "c", "c"]);
    });

    it("moves to the next item when the cursor is past the last fact of an item", async () => {
        const { handler, definition, log } = await setup();
        const input = createInput();
        const { controller } = createFakeTaskController({
            input,
            iterations: 2,
            output: { nextItem: 0, nextFact: 2 }
        });

        await handler.run({ input, controller, definition });

        expect(log.map(entry => entry.stepId)).toEqual(["c", "c"]);
    });

    it("does not resend when an iteration runs again after it finished", async () => {
        const { handler, definition, log } = await setup();
        const input = createInput();
        const { controller } = createFakeTaskController({ input });
        await handler.run({ input, controller, definition });
        log.length = 0;

        const result = await handler.run({ input, controller, definition });

        expect(result.status).toBe(TaskResultStatus.DONE);
        expect(log).toEqual([]);
    });

    it("skips the fact an interrupted iteration had started instead of sending it twice", async () => {
        const { handler, definition, log } = await setup();
        const input = createInput();
        const { controller } = createFakeTaskController({
            input,
            iterations: 2,
            output: { nextItem: 0, nextFact: 2 }
        });

        await handler.run({ input, controller, definition });

        expect(log.some(entry => entry.stepId === "b")).toBe(false);
    });

    it("ends with the timeout error when the last allowed iteration is also short of time", async () => {
        const { handler, definition } = await setup();
        const input = createInput();
        const { controller } = createFakeTaskController({
            input,
            iterations: REVIEW_NOTIFICATIONS_TASK_MAX_ITERATIONS,
            isCloseToTimeout: () => true
        });

        const result = await handler.run({ input, controller, definition });

        expect(result).toEqual({
            status: TaskResultStatus.ERROR,
            error: {
                message: "The review notifications did not finish in time.",
                code: REVIEW_NOTIFICATIONS_TIMEOUT_ERROR_CODE
            }
        });
        expect(REVIEW_NOTIFICATIONS_TIMEOUT_ERROR_CODE).toBe(
            "Workflows/ReviewNotifications/Timeout"
        );
    });

    describe("deleting its own record", () => {
        const hookParams = async () => {
            const { handler, definition } = await setup();
            const { task } = createFakeTaskController({ taskId: "task-9" });
            return { handler, params: { task, definition } as never };
        };

        it("deletes the task when it is done", async () => {
            const { handler, params } = await hookParams();

            await handler.onDone?.(params);

            expect(recordingDeleteTask.deletedIds).toEqual(["task-9"]);
        });

        it("deletes the task when it fails, also at the max iterations", async () => {
            const { handler, params } = await hookParams();

            await handler.onError?.(params);

            expect(recordingDeleteTask.deletedIds).toEqual(["task-9"]);
        });

        it("logs a failed delete and never throws", async () => {
            const { handler, params } = await hookParams();
            recordingDeleteTask.mode = "throw";

            await expect(handler.onDone?.(params)).resolves.toBeUndefined();

            expect(loggedErrors).toEqual([
                {
                    message: "Could not delete the review notifications task.",
                    fields: { errorName: "Error", taskId: "task-9" }
                }
            ]);
        });
    });
});
