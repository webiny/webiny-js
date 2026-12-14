import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ReviewAlreadyOwnerError } from "~/admin/domain/review/errors.js";
import type { ReviewInvalidStateError } from "~/admin/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/admin/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/admin/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/admin/domain/review/errors.js";
import type { ReviewStepGatewayParams } from "~/admin/review/gateway/params.js";
import type { Review } from "~/admin/review/domain/types.js";

export type StartReviewStepUseCaseParams = ReviewStepGatewayParams;

export interface IStartReviewStepErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    alreadyOwner: ReviewAlreadyOwnerError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetSync: ReviewTargetSyncError;
    domain: DomainError;
}

type UseCaseError = IStartReviewStepErrors[keyof IStartReviewStepErrors];

/*
 * The viewer starts reviewing a step. A failure is the failed `Result`: the API's error as a
 * `DomainError` with its code and data, recognized with `error.is(code)`.
 */
export interface IStartReviewStepUseCase {
    execute(params: StartReviewStepUseCaseParams): Promise<Result<Review, UseCaseError>>;
}

export const StartReviewStepUseCase = createAbstraction<IStartReviewStepUseCase>(
    "Workflows/StartReviewStepUseCase"
);

export namespace StartReviewStepUseCase {
    export type Interface = IStartReviewStepUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Review, UseCaseError>>;
    export type Params = StartReviewStepUseCaseParams;
}
