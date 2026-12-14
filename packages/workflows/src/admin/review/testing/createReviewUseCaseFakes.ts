import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import { ReviewStepRunGoneError } from "~/admin/domain/review/errors.js";
import type { Mock } from "vitest";
import type { ApproveReviewStepUseCase } from "~/admin/review/useCases/approveReviewStep/abstractions.js";
import type { CancelReviewUseCase } from "~/admin/review/useCases/cancelReview/abstractions.js";
import type { GetReviewUseCase } from "~/admin/review/useCases/getReview/abstractions.js";
import type { GetStepRunUseCase } from "~/admin/review/useCases/getStepRun/abstractions.js";
import type { ListReviewStepCandidatesUseCase } from "~/admin/review/useCases/listReviewStepCandidates/abstractions.js";
import type { ReassignReviewStepUseCase } from "~/admin/review/useCases/reassignReviewStep/abstractions.js";
import type { RejectReviewStepUseCase } from "~/admin/review/useCases/rejectReviewStep/abstractions.js";
import type { RestartReviewStepUseCase } from "~/admin/review/useCases/restartReviewStep/abstractions.js";
import type { StartReviewStepUseCase } from "~/admin/review/useCases/startReviewStep/abstractions.js";
import type { TakeOverReviewStepUseCase } from "~/admin/review/useCases/takeOverReviewStep/abstractions.js";
import { createReview } from "./reviewFixtures.js";
import { createReviewWithFlags } from "./reviewFixtures.js";

// One use case's `execute` as a vitest mock (R355).
export interface UseCaseFake<TExecute extends (...args: any[]) => any> {
    execute: Mock<TExecute>;
}

// One fake per use case the details drawer and the action dialogs inject, by use-case name.
export interface ReviewUseCaseFakes {
    getReview: UseCaseFake<GetReviewUseCase.Interface["execute"]>;
    getStepRun: UseCaseFake<GetStepRunUseCase.Interface["execute"]>;
    listReviewStepCandidates: UseCaseFake<ListReviewStepCandidatesUseCase.Interface["execute"]>;
    startReviewStep: UseCaseFake<StartReviewStepUseCase.Interface["execute"]>;
    takeOverReviewStep: UseCaseFake<TakeOverReviewStepUseCase.Interface["execute"]>;
    reassignReviewStep: UseCaseFake<ReassignReviewStepUseCase.Interface["execute"]>;
    approveReviewStep: UseCaseFake<ApproveReviewStepUseCase.Interface["execute"]>;
    rejectReviewStep: UseCaseFake<RejectReviewStepUseCase.Interface["execute"]>;
    cancelReview: UseCaseFake<CancelReviewUseCase.Interface["execute"]>;
    restartReviewStep: UseCaseFake<RestartReviewStepUseCase.Interface["execute"]>;
}

/*
 * Fresh fakes with the defaults of the old bundle fake: the review loads with its flags, no task
 * is found (`Workflows/Review/StepRunGone`), nobody can be picked, and every action resolves
 * the default review, each as a `Result`. Tests override one with
 * `mockResolvedValue(Result.ok(...))` or `mockResolvedValue(Result.fail(...))`.
 */
export const createReviewUseCaseFakes = (): ReviewUseCaseFakes => {
    const review = createReview();
    const reviewWithFlags = createReviewWithFlags(review);
    return {
        getReview: {
            execute: vi
                .fn<GetReviewUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(reviewWithFlags))
        },
        getStepRun: {
            execute: vi
                .fn<GetStepRunUseCase.Interface["execute"]>()
                .mockImplementation(async params => {
                    return Result.fail(
                        new ReviewStepRunGoneError({
                            reviewId: params.reviewId,
                            stepId: params.stepId,
                            taskId: params.taskId
                        })
                    );
                })
        },
        listReviewStepCandidates: {
            execute: vi
                .fn<ListReviewStepCandidatesUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok([]))
        },
        startReviewStep: {
            execute: vi
                .fn<StartReviewStepUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(review))
        },
        takeOverReviewStep: {
            execute: vi
                .fn<TakeOverReviewStepUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(review))
        },
        reassignReviewStep: {
            execute: vi
                .fn<ReassignReviewStepUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(review))
        },
        approveReviewStep: {
            execute: vi
                .fn<ApproveReviewStepUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(review))
        },
        rejectReviewStep: {
            execute: vi
                .fn<RejectReviewStepUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(review))
        },
        cancelReview: {
            execute: vi
                .fn<CancelReviewUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(review))
        },
        restartReviewStep: {
            execute: vi
                .fn<RestartReviewStepUseCase.Interface["execute"]>()
                .mockResolvedValue(Result.ok(review))
        }
    };
};
