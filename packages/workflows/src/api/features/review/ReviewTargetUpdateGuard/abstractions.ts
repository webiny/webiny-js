import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewTargetLockedError } from "~/api/domain/review/errors.js";
import type { GetBoundWorkflowUseCase } from "~/api/features/workflow/GetBoundWorkflow/index.js";
import type { GetActiveTargetReviewUseCase } from "~/api/features/review/GetActiveTargetReview/index.js";

export interface ReviewTargetUpdateGuardParams {
    model: string;
    targetRevisionId: string;
}

type GuardError =
    | ReviewTargetLockedError
    | GetBoundWorkflowUseCase.Error
    | GetActiveTargetReviewUseCase.Error;

export interface IReviewTargetUpdateGuard {
    check(params: ReviewTargetUpdateGuardParams): Promise<Result<void, GuardError>>;
}

export const ReviewTargetUpdateGuard =
    createAbstraction<IReviewTargetUpdateGuard>("ReviewTargetUpdateGuard");

export namespace ReviewTargetUpdateGuard {
    export type Interface = IReviewTargetUpdateGuard;
    export type Params = ReviewTargetUpdateGuardParams;
    export type Error = GuardError;
    export type Return = Promise<Result<void, GuardError>>;
}
