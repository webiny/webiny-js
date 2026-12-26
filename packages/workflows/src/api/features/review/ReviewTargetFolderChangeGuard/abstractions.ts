import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewTargetLockedError } from "~/api/domain/review/errors.js";
import type { GetBoundWorkflowUseCase } from "~/api/features/workflow/GetBoundWorkflow/index.js";
import type { ListTargetReviewsUseCase } from "~/api/features/review/ListTargetReviews/index.js";

export interface ReviewTargetFolderChangeGuardParams {
    model: string;
    targetId: string;
}

type GuardError =
    | ReviewTargetLockedError
    | GetBoundWorkflowUseCase.Error
    | ListTargetReviewsUseCase.Error;

export interface IReviewTargetFolderChangeGuard {
    check(params: ReviewTargetFolderChangeGuardParams): Promise<Result<void, GuardError>>;
}

export const ReviewTargetFolderChangeGuard = createAbstraction<IReviewTargetFolderChangeGuard>(
    "ReviewTargetFolderChangeGuard"
);

export namespace ReviewTargetFolderChangeGuard {
    export type Interface = IReviewTargetFolderChangeGuard;
    export type Params = ReviewTargetFolderChangeGuardParams;
    export type Error = GuardError;
    export type Return = Promise<Result<void, GuardError>>;
}
