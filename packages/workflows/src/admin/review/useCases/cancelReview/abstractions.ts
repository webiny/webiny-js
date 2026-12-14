import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ReviewInvalidStateError } from "~/admin/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/admin/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/admin/domain/review/errors.js";
import type { CancelReviewGatewayParams } from "~/admin/review/gateway/params.js";
import type { Review } from "~/admin/review/domain/types.js";

export type CancelReviewUseCaseParams = CancelReviewGatewayParams;

export interface ICancelReviewErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetSync: ReviewTargetSyncError;
    domain: DomainError;
}

type UseCaseError = ICancelReviewErrors[keyof ICancelReviewErrors];

/*
 * Cancels a review. A failure is the failed `Result`: the API's error as a `DomainError` with its
 * code and data, recognized with `error.is(code)`.
 */
export interface ICancelReviewUseCase {
    execute(params: CancelReviewUseCaseParams): Promise<Result<Review, UseCaseError>>;
}

export const CancelReviewUseCase = createAbstraction<ICancelReviewUseCase>(
    "Workflows/CancelReviewUseCase"
);

export namespace CancelReviewUseCase {
    export type Interface = ICancelReviewUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Review, UseCaseError>>;
    export type Params = CancelReviewUseCaseParams;
}
