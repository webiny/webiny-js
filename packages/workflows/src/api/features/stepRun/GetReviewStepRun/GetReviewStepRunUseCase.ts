import { Result } from "@webiny/feature/api";
import { TaskDataStatus } from "@webiny/api-core/features/task/TaskService/index.js";
import { type TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import type { ReviewStepRunInfo } from "~/api/domain/review/ReviewStepRunInfo.js";
import type { ReviewStep } from "~/api/domain/review/types.js";
import type { ReviewStepRun } from "~/api/domain/review/types.js";
import type { StepRunOutcome } from "~/api/domain/review/types.js";
import type { StepRunTaskStatus } from "~/shared/review/StepRunTaskStatus.js";
import { GetTaskUseCase } from "@webiny/background-tasks/api/features/GetTask/index.js";
import { TaskNotFoundError } from "@webiny/background-tasks/api/domain/errors.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import { ReviewStepRunNotFoundError } from "~/api/domain/review/errors.js";
import { GetReviewStepRunUseCase as UseCase } from "./abstractions.js";

interface StepRunAttempt {
    startedOn: string | null;
    finishedOn: string | null;
    outcome: StepRunOutcome | null;
    reason: string | null;
}

class GetReviewStepRunUseCaseImpl implements UseCase.Interface {
    private static readonly STATUS_BY_TASK_STATUS: Record<TaskDataStatus, StepRunTaskStatus> = {
        [TaskDataStatus.PENDING]: "pending",
        [TaskDataStatus.RUNNING]: "running",
        [TaskDataStatus.SUCCESS]: "done",
        [TaskDataStatus.FAILED]: "failed",
        [TaskDataStatus.ABORTED]: "aborted"
    };

    constructor(
        private repository: ReviewRepository.Interface,
        private getTask: GetTaskUseCase.Interface
    ) {}

    async execute(input: UseCase.Input): UseCase.Return {
        const loaded = await this.repository.get(input.reviewId);
        if (loaded.isFail()) {
            return Result.fail(loaded.error);
        }

        const step = loaded.value.steps.find(item => item.id === input.stepId);
        const isCurrent = step?.taskId === input.taskId;
        const isEarlier = step?.runs.some(run => run.taskId === input.taskId);
        if (!step || !(isCurrent || isEarlier)) {
            return Result.fail(
                new ReviewStepRunNotFoundError({
                    reviewId: input.reviewId,
                    stepId: input.stepId,
                    taskId: input.taskId
                })
            );
        }

        const task = await this.getTask.execute(input.taskId);
        if (task.isFail()) {
            if (task.error instanceof TaskNotFoundError) {
                return Result.ok(null);
            }
            return Result.fail(new ReviewPersistenceError(task.error));
        }

        const info = GetReviewStepRunUseCaseImpl.infoOf(step, input.taskId, task.value);
        return Result.ok(info);
    }

    private static infoOf(
        step: ReviewStep,
        taskId: string,
        task: TaskService.Task
    ): ReviewStepRunInfo {
        const earlier = step.runs.find(run => run.taskId === taskId);

        let attempt = GetReviewStepRunUseCaseImpl.currentAttempt(step);
        if (step.taskId !== taskId && earlier) {
            attempt = GetReviewStepRunUseCaseImpl.earlierAttempt(earlier);
        }

        return {
            taskId,
            status: GetReviewStepRunUseCaseImpl.STATUS_BY_TASK_STATUS[task.taskStatus],
            startedOn: attempt.startedOn ?? task.startedOn ?? null,
            finishedOn: attempt.finishedOn ?? task.finishedOn ?? null,
            iterations: GetReviewStepRunUseCaseImpl.runCount(task),
            outcome: attempt.outcome,
            reason: attempt.reason
        };
    }

    private static currentAttempt(step: ReviewStep): StepRunAttempt {
        const attempt: StepRunAttempt = {
            startedOn: step.startedOn,
            finishedOn: step.finishedOn,
            outcome: null,
            reason: null
        };
        if (step.state === "failed") {
            attempt.outcome = "failed";
            attempt.reason = step.comment;
        }
        if (step.state === "approved") {
            attempt.outcome = "approved";
        }
        if (step.state === "rejected") {
            attempt.outcome = "rejected";
        }
        if (step.state === "overridden") {
            attempt.outcome = "overridden";
        }
        return attempt;
    }

    private static earlierAttempt(run: ReviewStepRun): StepRunAttempt {
        return {
            startedOn: run.startedOn,
            finishedOn: run.finishedOn,
            outcome: run.outcome,
            reason: run.reason
        };
    }

    private static runCount(task: TaskService.Task): number {
        const storedWaits = task.output?.idWaits;
        const idWaits = typeof storedWaits === "number" ? storedWaits : task.iterations - 1;
        return Math.max(0, task.iterations - idWaits);
    }
}

export const GetReviewStepRunUseCase = UseCase.createImplementation({
    implementation: GetReviewStepRunUseCaseImpl,
    dependencies: [ReviewRepository, GetTaskUseCase]
});
