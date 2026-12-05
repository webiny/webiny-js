import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { ReviewInvalidStateError } from "~/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/domain/review/errors.js";
import type { ReviewNotOwnerError } from "~/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/domain/review/errors.js";
import type { ReviewValidationError } from "~/domain/review/errors.js";
import type { ApproveReviewGatewayParams } from "~/review/gateway/params.js";
import type { Review } from "~/review/domain/types.js";

export type ApproveReviewStepUseCaseParams = ApproveReviewGatewayParams;

export interface IApproveReviewStepErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    notOwner: ReviewNotOwnerError;
    validation: ReviewValidationError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetSync: ReviewTargetSyncError;
    gateway: GatewayError;
}

type UseCaseError = IApproveReviewStepErrors[keyof IApproveReviewStepErrors];

/*
 * Approves a step, with an optional comment. A failure is the failed `Result`: the API's error as a
 * `GatewayError` with its code and data, recognized with `error.is(code)`.
 */
export interface IApproveReviewStepUseCase {
    execute(params: ApproveReviewStepUseCaseParams): Promise<Result<Review, UseCaseError>>;
}

export const ApproveReviewStepUseCase = createAbstraction<IApproveReviewStepUseCase>(
    "Workflows/ApproveReviewStepUseCase"
);

export namespace ApproveReviewStepUseCase {
    export type Interface = IApproveReviewStepUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Review, UseCaseError>>;
    export type Params = ApproveReviewStepUseCaseParams;
}
