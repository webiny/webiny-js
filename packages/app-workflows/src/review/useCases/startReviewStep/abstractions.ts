import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { ReviewAlreadyOwnerError } from "~/domain/review/errors.js";
import type { ReviewInvalidStateError } from "~/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/domain/review/errors.js";
import type { ReviewStepGatewayParams } from "~/review/gateway/params.js";
import type { Review } from "~/review/domain/types.js";

export type StartReviewStepUseCaseParams = ReviewStepGatewayParams;

export interface IStartReviewStepErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    alreadyOwner: ReviewAlreadyOwnerError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetSync: ReviewTargetSyncError;
    gateway: GatewayError;
}

type UseCaseError = IStartReviewStepErrors[keyof IStartReviewStepErrors];

/*
 * The viewer starts reviewing a step. A failure is the failed `Result`: the API's error as a
 * `GatewayError` with its code and data, recognized with `error.is(code)`.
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
