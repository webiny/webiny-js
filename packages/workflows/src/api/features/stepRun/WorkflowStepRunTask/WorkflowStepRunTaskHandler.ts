import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import "@webiny/background-tasks/api/features/TaskController/augmentation.js";
import type { BaseError } from "@webiny/feature/api";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { type IResponseError } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { type TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { Review } from "~/api/domain/review/Review.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import { ReviewTargetSyncError } from "~/api/domain/review/errors.js";
import type { ReviewStep } from "~/api/domain/review/types.js";
import { ApproveReviewStepUseCase } from "~/api/features/review/ApproveReviewStep/index.js";
import { RejectReviewStepUseCase } from "~/api/features/review/RejectReviewStep/index.js";
import { ReviewSaver } from "~/api/features/review/ReviewSaver/abstractions.js";
import { STEP_RUN_MIN_TIMEOUT_MS } from "../constants.js";
import { STEP_RUN_NEUTRAL_ABORTED_REASON } from "../constants.js";
import { STEP_RUN_NEUTRAL_FAILED_REASON } from "../constants.js";
import { STEP_RUN_TASKID_WAIT_SECONDS } from "../constants.js";
import { STEP_RUN_TASKID_WAIT_TRIES } from "../constants.js";
import { STEP_RUN_TIMEOUT_MARGIN_MS } from "../constants.js";
import { STEP_RUN_UNEXPECTED_ERROR_CODE } from "../constants.js";
import { STEP_RUN_UNEXPECTED_ERROR_MESSAGE } from "../constants.js";
import { StepRunFailure } from "../StepRunFailure.js";
import type { StepRunner } from "../StepRunner/index.js";
import { StepRunScope } from "../StepRunScope/index.js";
import { StepRunnerRegistryService } from "../StepRunnerRegistryService/index.js";
import type { StepRunTaskInput } from "../types.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";
import { REJECT_COMMENT_MIN_LENGTH } from "~/shared/review/constants.js";

type RunParams = TaskHandler.RunParams<StepRunTaskInput>;
type HookParams = TaskHandler.LifecycleHookParams<StepRunTaskInput>;

class WorkflowStepRunTaskHandlerImpl implements TaskHandler.Interface<StepRunTaskInput> {
    public constructor(
        private repository: ReviewRepository.Interface,
        private saver: ReviewSaver.Interface,
        private logger: Logger.Interface,
        private runners: StepRunnerRegistryService.Interface,
        private approveStep: ApproveReviewStepUseCase.Interface,
        private rejectStep: RejectReviewStepUseCase.Interface,
        private identityContext: IdentityContext.Interface,
        private stepRunScope: StepRunScope.Interface
    ) {}

    public async run({ input, controller }: RunParams) {
        const { reviewId, stepId } = input;
        const task = controller.state.getTask();

        const loaded = await this.repository.get(reviewId);
        if (loaded.isFail() && !(loaded.error instanceof ReviewNotFoundError)) {
            this.logger.error(
                {
                    err: PersistenceError.sourceOf(loaded.error),
                    taskId: task.id,
                    reviewId,
                    stepId
                },
                "Could not read the review in a step run."
            );
            return controller.response.error(
                WorkflowStepRunTaskHandlerImpl.errorResponse(loaded.error)
            );
        }
        const data = loaded.isOk() ? loaded.value : null;
        let stale: string | null = "The review was not found.";
        if (data) {
            stale = Review.fromData(data).staleStepRunReason(stepId, {
                id: task.id,
                createdById: task.createdBy.id
            });
        }

        if (!data || stale) {
            const step = data ? data.steps.find(item => item.id === stepId) : undefined;
            const taskIdNotSaved =
                !data ||
                (data.isActive &&
                    data.state === "inProgress" &&
                    step !== undefined &&
                    step.taskId !== task.id);
            if (taskIdNotSaved && task.iterations <= STEP_RUN_TASKID_WAIT_TRIES) {
                return controller.response.continue(input, {
                    seconds: STEP_RUN_TASKID_WAIT_SECONDS
                });
            }
            this.logger.info(
                { taskId: task.id, reviewId, stepId, stale },
                "Ignored a stale step run."
            );
            return controller.response.done();
        }
        const step = data.steps.find(item => item.id === stepId) as ReviewStep;

        const requester = data.createdBy;
        const identity = ReviewActor.from(requester).toRequesterIdentity();

        return this.identityContext.withIdentity(identity, async () => {
            try {
                const runner = this.runners.get(step.type);
                if (!runner) {
                    throw new StepRunFailure(`The step type "${step.type}" is not available.`);
                }
                const output = controller.state.getOutput();
                const idWaits =
                    typeof output?.idWaits === "number" ? output.idWaits : task.iterations - 1;
                const iteration = task.iterations - idWaits;
                const state = (output?.state ?? null) as Record<string, unknown> | null;

                if (runner.singleRun) {
                    if (iteration > 1) {
                        throw new StepRunFailure(runner.failureReasons.error);
                    }
                    await controller.state.updateOutput({ idWaits, state });
                }

                const timeout = new AbortController();
                const budget =
                    controller.runtime.getRemainingMilliseconds() - STEP_RUN_TIMEOUT_MARGIN_MS;
                let timer: ReturnType<typeof setTimeout> | undefined;
                if (budget < STEP_RUN_MIN_TIMEOUT_MS) {
                    timeout.abort();
                } else {
                    timer = setTimeout(() => timeout.abort(), budget);
                }

                let outcome: StepRunner.Outcome;
                try {
                    outcome = await this.stepRunScope.run(() =>
                        runner.run({
                            review: data,
                            step,
                            requester,
                            task: { id: task.id, createdById: task.createdBy.id },
                            iteration,
                            state,
                            signal: timeout.signal
                        })
                    );
                } finally {
                    clearTimeout(timer);
                }

                const after = await this.repository.get(reviewId);
                if (after.isFail()) {
                    this.logger.error(
                        {
                            err: PersistenceError.sourceOf(after.error),
                            taskId: task.id,
                            reviewId,
                            stepId
                        },
                        "Could not read the review to apply the automation outcome."
                    );
                    return controller.response.error(
                        WorkflowStepRunTaskHandlerImpl.errorResponse(after.error)
                    );
                }
                const staleAfter = Review.fromData(after.value).staleStepRunReason(stepId, {
                    id: task.id,
                    createdById: task.createdBy.id
                });
                if (staleAfter) {
                    this.logger.info(
                        { taskId: task.id, reviewId, stepId, stale: staleAfter },
                        "Ignored a stale step run outcome."
                    );
                    return controller.response.done();
                }

                switch (outcome.type) {
                    case "approved": {
                        const approved = await this.approveStep.execute({
                            reviewId,
                            stepId,
                            actor: runner.getActor(requester),
                            actorTeamIds: [],
                            comment: outcome.comment,
                            issues: outcome.issues
                        });
                        if (approved.isFail()) {
                            this.logger.error(
                                {
                                    err: PersistenceError.sourceOf(approved.error),
                                    taskId: task.id,
                                    reviewId,
                                    stepId
                                },
                                "Applying the automation outcome failed."
                            );
                            throw new StepRunFailure(runner.failureReasons.error);
                        }
                        return controller.response.done();
                    }
                    case "rejected": {
                        const comment = (outcome.comment ?? "").trim();
                        if (comment.length < REJECT_COMMENT_MIN_LENGTH) {
                            throw new StepRunFailure(runner.failureReasons.error);
                        }
                        const rejected = await this.rejectStep.execute({
                            reviewId,
                            stepId,
                            actor: runner.getActor(requester),
                            actorTeamIds: [],
                            comment,
                            issues: outcome.issues
                        });
                        if (rejected.isFail()) {
                            this.logger.error(
                                {
                                    err: PersistenceError.sourceOf(rejected.error),
                                    taskId: task.id,
                                    reviewId,
                                    stepId
                                },
                                "Applying the automation outcome failed."
                            );
                            throw new StepRunFailure(runner.failureReasons.error);
                        }
                        return controller.response.done();
                    }
                    case "continue": {
                        await controller.state.updateOutput({
                            idWaits,
                            state: outcome.state !== undefined ? outcome.state : state
                        });
                        return controller.response.continue(
                            input,
                            outcome.wait ? { seconds: outcome.wait } : undefined
                        );
                    }
                    default:
                        throw new StepRunFailure(runner.failureReasons.error);
                }
            } catch (error) {
                if (!(error instanceof StepRunFailure)) {
                    this.logger.error(
                        { err: error, taskId: task.id, reviewId, stepId },
                        "The step run failed with an unexpected error."
                    );
                    return controller.response.error({
                        message: STEP_RUN_UNEXPECTED_ERROR_MESSAGE,
                        code: STEP_RUN_UNEXPECTED_ERROR_CODE
                    });
                }

                const current = await this.repository.get(reviewId);
                if (current.isFail()) {
                    this.logger.error(
                        {
                            err: PersistenceError.sourceOf(current.error),
                            taskId: task.id,
                            reviewId,
                            stepId
                        },
                        "Could not read the review to fail the step."
                    );
                    return controller.response.error(
                        WorkflowStepRunTaskHandlerImpl.errorResponse(current.error)
                    );
                }
                const staleNow = Review.fromData(current.value).staleStepRunReason(stepId, {
                    id: task.id,
                    createdById: task.createdBy.id
                });
                if (staleNow) {
                    this.logger.info(
                        {
                            taskId: task.id,
                            reviewId,
                            stepId,
                            stale: staleNow,
                            reason: error.reason
                        },
                        "Ignored a stale step run failure."
                    );
                    return controller.response.done();
                }
                const review = Review.fromData(current.value);
                const failed = review.fail({
                    stepId,
                    reason: error.reason,
                    now: new Date().toISOString()
                });
                if (failed.isFail()) {
                    this.logger.error(
                        {
                            err: PersistenceError.sourceOf(failed.error),
                            taskId: task.id,
                            reviewId,
                            stepId
                        },
                        "Could not fail the step after a step run failure."
                    );
                    return controller.response.error(
                        WorkflowStepRunTaskHandlerImpl.errorResponse(failed.error)
                    );
                }
                const saved = await this.saver.save(review);
                if (saved.isFail()) {
                    this.logger.error(
                        {
                            err: PersistenceError.sourceOf(saved.error),
                            taskId: task.id,
                            reviewId,
                            stepId
                        },
                        "Could not save the failed step after a step run failure."
                    );
                    if (!(saved.error instanceof ReviewTargetSyncError)) {
                        return controller.response.error(
                            WorkflowStepRunTaskHandlerImpl.errorResponse(saved.error)
                        );
                    }
                }
                return controller.response.done();
            }
        });
    }

    public createInputValidation({ validator }: TaskDefinition.CreateInputValidationParams) {
        return {
            reviewId: validator.string(),
            stepId: validator.string()
        };
    }

    public async onError({ task }: HookParams): Promise<void> {
        const { reviewId, stepId }: Partial<StepRunTaskInput> = task.input ?? {};
        if (typeof reviewId !== "string" || typeof stepId !== "string") {
            this.logger.info({ taskId: task.id }, "Ignored a step run hook with a bad input.");
            return;
        }
        try {
            const loaded = await this.repository.get(reviewId);
            if (loaded.isFail()) {
                if (loaded.error instanceof ReviewNotFoundError) {
                    this.logger.info(
                        { taskId: task.id, reviewId },
                        "Ignored a step run hook: no review."
                    );
                    return;
                }
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(loaded.error),
                        taskId: task.id,
                        reviewId
                    },
                    "Could not read the review in a step run hook."
                );
                return;
            }
            const stale = Review.fromData(loaded.value).staleStepRunReason(stepId, {
                id: task.id,
                createdById: task.createdBy.id
            });
            if (stale) {
                this.logger.info(
                    { taskId: task.id, reviewId, stepId, stale },
                    "Ignored a stale step run hook."
                );
                return;
            }
            this.logger.error(
                { err: task.output?.error, taskId: task.id, reviewId, stepId },
                "The step run task ended with an error."
            );
            const step = loaded.value.steps.find(item => item.id === stepId);
            const runner = step ? this.runners.get(step.type) : null;
            const reason = runner ? runner.failureReasons.error : STEP_RUN_NEUTRAL_FAILED_REASON;
            const review = Review.fromData(loaded.value);
            const failed = review.fail({ stepId, reason, now: new Date().toISOString() });
            if (failed.isFail()) {
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(failed.error),
                        taskId: task.id,
                        reviewId,
                        stepId
                    },
                    "Could not fail the step after a step run error."
                );
                return;
            }
            const saved = await this.saver.save(review);
            if (saved.isFail()) {
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(saved.error),
                        taskId: task.id,
                        reviewId,
                        stepId
                    },
                    "Could not save the failed step after a step run error."
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, taskId: task.id, reviewId, stepId },
                "A step run error hook threw."
            );
        }
    }

    public async onMaxIterations({ task }: HookParams): Promise<void> {
        const { reviewId, stepId }: Partial<StepRunTaskInput> = task.input ?? {};
        if (typeof reviewId !== "string" || typeof stepId !== "string") {
            this.logger.info({ taskId: task.id }, "Ignored a step run hook with a bad input.");
            return;
        }
        try {
            const loaded = await this.repository.get(reviewId);
            if (loaded.isFail()) {
                if (loaded.error instanceof ReviewNotFoundError) {
                    this.logger.info(
                        { taskId: task.id, reviewId },
                        "Ignored a step run hook: no review."
                    );
                    return;
                }
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(loaded.error),
                        taskId: task.id,
                        reviewId
                    },
                    "Could not read the review in a step run hook."
                );
                return;
            }
            const stale = Review.fromData(loaded.value).staleStepRunReason(stepId, {
                id: task.id,
                createdById: task.createdBy.id
            });
            if (stale) {
                this.logger.info(
                    { taskId: task.id, reviewId, stepId, stale },
                    "Ignored a stale step run hook."
                );
                return;
            }
            const step = loaded.value.steps.find(item => item.id === stepId) as ReviewStep;
            const runner = this.runners.get(step.type);
            let reason = STEP_RUN_NEUTRAL_FAILED_REASON;
            if (runner) {
                reason = runner.maxIterationsReason(step);
            }
            const review = Review.fromData(loaded.value);
            const failed = review.fail({ stepId, reason, now: new Date().toISOString() });
            if (failed.isFail()) {
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(failed.error),
                        taskId: task.id,
                        reviewId,
                        stepId
                    },
                    "Could not fail the step at the iteration ceiling."
                );
                return;
            }
            const saved = await this.saver.save(review);
            if (saved.isFail()) {
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(saved.error),
                        taskId: task.id,
                        reviewId,
                        stepId
                    },
                    "Could not save the failed step at the iteration ceiling."
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, taskId: task.id, reviewId, stepId },
                "A step run max iterations hook threw."
            );
        }
    }

    public async onAbort({ task }: HookParams): Promise<void> {
        const { reviewId, stepId }: Partial<StepRunTaskInput> = task.input ?? {};
        if (typeof reviewId !== "string" || typeof stepId !== "string") {
            this.logger.info({ taskId: task.id }, "Ignored a step run hook with a bad input.");
            return;
        }
        try {
            const loaded = await this.repository.get(reviewId);
            if (loaded.isFail()) {
                if (loaded.error instanceof ReviewNotFoundError) {
                    this.logger.info(
                        { taskId: task.id, reviewId },
                        "Ignored a step run hook: no review."
                    );
                    return;
                }
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(loaded.error),
                        taskId: task.id,
                        reviewId
                    },
                    "Could not read the review in a step run hook."
                );
                return;
            }
            const stale = Review.fromData(loaded.value).staleStepRunReason(stepId, {
                id: task.id,
                createdById: task.createdBy.id
            });
            if (stale) {
                this.logger.info(
                    { taskId: task.id, reviewId, stepId, stale },
                    "Ignored a stale step run hook."
                );
                return;
            }
            const step = loaded.value.steps.find(item => item.id === stepId);
            const runner = step ? this.runners.get(step.type) : null;
            const reason = runner ? runner.failureReasons.aborted : STEP_RUN_NEUTRAL_ABORTED_REASON;
            const review = Review.fromData(loaded.value);
            const failed = review.fail({ stepId, reason, now: new Date().toISOString() });
            if (failed.isFail()) {
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(failed.error),
                        taskId: task.id,
                        reviewId,
                        stepId
                    },
                    "Could not fail the step after a step run abort."
                );
                return;
            }
            const saved = await this.saver.save(review);
            if (saved.isFail()) {
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(saved.error),
                        taskId: task.id,
                        reviewId,
                        stepId
                    },
                    "Could not save the failed step after a step run abort."
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, taskId: task.id, reviewId, stepId },
                "A step run abort hook threw."
            );
        }
    }

    private static errorResponse(error: BaseError<unknown>): IResponseError {
        return { message: error.message, code: error.code };
    }
}

export const WorkflowStepRunTaskHandler = TaskHandler.createImplementation({
    implementation: WorkflowStepRunTaskHandlerImpl,
    dependencies: [
        ReviewRepository,
        ReviewSaver,
        Logger,
        StepRunnerRegistryService,
        ApproveReviewStepUseCase,
        RejectReviewStepUseCase,
        IdentityContext,
        StepRunScope
    ]
});
