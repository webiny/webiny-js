import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TaskDataStatus } from "@webiny/api-core/features/task/TaskService/index.js";
import { GetTaskUseCase } from "@webiny/background-tasks/api/features/GetTask/index.js";
import { TaskNotFoundError } from "@webiny/background-tasks/api/domain/errors.js";
import { Review } from "~/api/domain/review/Review.js";
import { ReviewTargetSyncError } from "~/api/domain/review/errors.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import { STEP_RUN_NEUTRAL_FAILED_REASON } from "~/api/features/stepRun/constants.js";
import { STEP_RUN_STUCK_GRACE_MS } from "~/api/features/stepRun/constants.js";
import { ReviewSaver } from "~/api/features/review/ReviewSaver/abstractions.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { StepRunnerRegistryService } from "~/api/features/stepRun/StepRunnerRegistryService/index.js";
import { StuckStepService as Abstraction } from "./abstractions.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";

class StuckStepServiceImpl implements Abstraction.Interface {
    constructor(
        private getTask: GetTaskUseCase.Interface,
        private repository: ReviewRepository.Interface,
        private saver: ReviewSaver.Interface,
        private logger: Logger.Interface,
        private runners: StepRunnerRegistryService.Interface
    ) {}

    async check(review: ReviewData): Promise<ReviewData> {
        const step = review.steps.find(item => item.id === review.currentStepId);
        if (!step || step.state !== "inReview") {
            return review;
        }
        const taskId = step.taskId;
        if (!taskId) {
            return review;
        }

        const read = await this.getTask.execute(taskId);
        if (read.isFail() && !(read.error instanceof TaskNotFoundError)) {
            this.logger.error(
                { err: read.error, reviewId: review.id, stepId: step.id, taskId },
                "Could not read the step run task; the review is returned as read."
            );
            return review;
        }
        const task = read.isOk() ? read.value : null;
        if (!task) {
            const stepSince = Date.parse(step.startedOn ?? step.reachedOn ?? review.lastChangedOn);
            if (!(Date.now() - stepSince > STEP_RUN_STUCK_GRACE_MS)) {
                return review;
            }
        } else {
            if (
                task.taskStatus === TaskDataStatus.PENDING ||
                task.taskStatus === TaskDataStatus.RUNNING
            ) {
                return review;
            }
            if (task.taskStatus !== TaskDataStatus.SUCCESS) {
                const finishedAt = Date.parse(task.finishedOn ?? task.savedOn);
                if (!(Date.now() - finishedAt > STEP_RUN_STUCK_GRACE_MS)) {
                    return review;
                }
            }
        }

        const stale = Review.fromData(review).staleStepRunReason(step.id, {
            id: taskId,
            createdById: task ? task.createdBy.id : review.createdBy.id
        });
        if (stale) {
            this.logger.info(
                { reviewId: review.id, stepId: step.id, taskId, reason: stale },
                "Stuck detection skipped a stale step run."
            );
            return review;
        }

        const stored = await this.repository.get(review.id);
        if (stored.isFail()) {
            this.logger.error(
                {
                    err: PersistenceError.sourceOf(stored.error),
                    reviewId: review.id,
                    stepId: step.id,
                    taskId
                },
                "Could not re-read the review before failing a stuck step; it is returned as read."
            );
            return review;
        }
        const storedStale = Review.fromData(stored.value).staleStepRunReason(step.id, {
            id: taskId,
            createdById: task ? task.createdBy.id : stored.value.createdBy.id
        });
        if (storedStale) {
            this.logger.info(
                { reviewId: review.id, stepId: step.id, taskId, reason: storedStale },
                "Stuck detection skipped a step run that moved on after the review was read."
            );
            return stored.value;
        }

        const runner = this.runners.get(step.type);
        const stuck = Review.fromData(stored.value);
        const failed = stuck.fail({
            stepId: step.id,
            reason: runner ? runner.failureReasons.stuck : STEP_RUN_NEUTRAL_FAILED_REASON,
            now: new Date().toISOString()
        });
        if (failed.isFail()) {
            this.logger.error(
                {
                    err: PersistenceError.sourceOf(failed.error),
                    reviewId: review.id,
                    stepId: step.id,
                    taskId
                },
                "Could not mark the stuck step as failed; the review is returned as read."
            );
            return review;
        }

        try {
            const saved = await this.saver.save(stuck);
            if (saved.isOk()) {
                return saved.value;
            }
            if (saved.error instanceof ReviewTargetSyncError) {
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(saved.error),
                        reviewId: review.id,
                        stepId: step.id,
                        taskId
                    },
                    "The stuck step was failed, but syncing the target failed."
                );
                return saved.error.data.review;
            }
            this.logger.error(
                {
                    err: PersistenceError.sourceOf(saved.error),
                    reviewId: review.id,
                    stepId: step.id,
                    taskId
                },
                "Could not mark the stuck step as failed; the review is returned as read."
            );
            return review;
        } catch (error) {
            this.logger.error(
                { err: error, reviewId: review.id, stepId: step.id, taskId },
                "Could not mark the stuck step as failed; the review is returned as read."
            );
            return review;
        }
    }
}

export const StuckStepService = Abstraction.createImplementation({
    implementation: StuckStepServiceImpl,
    dependencies: [GetTaskUseCase, ReviewRepository, ReviewSaver, Logger, StepRunnerRegistryService]
});
