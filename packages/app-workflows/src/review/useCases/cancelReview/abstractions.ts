import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { ReviewInvalidStateError } from "~/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/domain/review/errors.js";
import type { CancelReviewGatewayParams } from "~/review/gateway/params.js";
import type { Review } from "~/review/domain/types.js";

export type CancelReviewUseCaseParams = CancelReviewGatewayParams;

export interface ICancelReviewErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetSync: ReviewTargetSyncError;
    gateway: GatewayError;
}

type UseCaseError = ICancelReviewErrors[keyof ICancelReviewErrors];

/*
 * Cancels a review. A failure is the failed `Result`: the API's error as a `GatewayError` with its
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
