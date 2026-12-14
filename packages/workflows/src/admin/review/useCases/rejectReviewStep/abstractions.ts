import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ReviewInvalidStateError } from "~/admin/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/admin/domain/review/errors.js";
import type { ReviewNotOwnerError } from "~/admin/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/admin/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/admin/domain/review/errors.js";
import type { ReviewValidationError } from "~/admin/domain/review/errors.js";
import type { RejectReviewGatewayParams } from "~/admin/review/gateway/params.js";
import type { Review } from "~/admin/review/domain/types.js";

export type RejectReviewStepUseCaseParams = RejectReviewGatewayParams;

export interface IRejectReviewStepErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    notOwner: ReviewNotOwnerError;
    validation: ReviewValidationError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetSync: ReviewTargetSyncError;
    domain: DomainError;
}

type UseCaseError = IRejectReviewStepErrors[keyof IRejectReviewStepErrors];

/*
 * Rejects a step with a comment. A failure is the failed `Result`: the API's error as a
 * `DomainError` with its code and data, recognized with `error.is(code)`.
 */
export interface IRejectReviewStepUseCase {
    execute(params: RejectReviewStepUseCaseParams): Promise<Result<Review, UseCaseError>>;
}

export const RejectReviewStepUseCase = createAbstraction<IRejectReviewStepUseCase>(
    "Workflows/RejectReviewStepUseCase"
);

export namespace RejectReviewStepUseCase {
    export type Interface = IRejectReviewStepUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Review, UseCaseError>>;
    export type Params = RejectReviewStepUseCaseParams;
}
