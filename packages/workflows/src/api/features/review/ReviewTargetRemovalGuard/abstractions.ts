import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewActiveOnTrashError } from "~/api/domain/review/errors.js";
import type { ReviewTargetLockedError } from "~/api/domain/review/errors.js";
import type { ReviewActiveOnTrashAction } from "~/shared/review/ReviewActiveOnTrashAction.js";
import type { GetBoundWorkflowUseCase } from "~/api/features/workflow/GetBoundWorkflow/index.js";
import type { ListReviewsByTargetsUseCase } from "~/api/features/review/ListReviewsByTargets/index.js";
import type { ListTargetReviewsUseCase } from "~/api/features/review/ListTargetReviews/index.js";

export interface ReviewTargetRemovalGuardParams {
    model: string;
    targetIds: string[];
    targetRevisionId?: string;
    action: ReviewActiveOnTrashAction | "move";
}

type GuardError =
    | ReviewActiveOnTrashError
    | ReviewTargetLockedError
    | GetBoundWorkflowUseCase.Error
    | ListReviewsByTargetsUseCase.Error
    | ListTargetReviewsUseCase.Error;

export interface IReviewTargetRemovalGuard {
    check(params: ReviewTargetRemovalGuardParams): Promise<Result<void, GuardError>>;
}

export const ReviewTargetRemovalGuard = createAbstraction<IReviewTargetRemovalGuard>(
    "ReviewTargetRemovalGuard"
);

export namespace ReviewTargetRemovalGuard {
    export type Interface = IReviewTargetRemovalGuard;
    export type Params = ReviewTargetRemovalGuardParams;
    export type Error = GuardError;
    export type Return = Promise<Result<void, GuardError>>;
}
