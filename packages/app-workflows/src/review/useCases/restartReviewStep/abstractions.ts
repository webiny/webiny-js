import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { ReviewInvalidStateError } from "~/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/domain/review/errors.js";
import type { ReviewStepGatewayParams } from "~/review/gateway/params.js";
import type { Review } from "~/review/domain/types.js";

export type RestartReviewStepUseCaseParams = ReviewStepGatewayParams;

export interface IRestartReviewStepErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetSync: ReviewTargetSyncError;
    gateway: GatewayError;
}

type UseCaseError = IRestartReviewStepErrors[keyof IRestartReviewStepErrors];

/*
 * Runs a failed automated step again. A failure is the failed `Result`: the API's error as a
 * `GatewayError` with its code and data, recognized with `error.is(code)`.
 */
export interface IRestartReviewStepUseCase {
    execute(params: RestartReviewStepUseCaseParams): Promise<Result<Review, UseCaseError>>;
}

export const RestartReviewStepUseCase = createAbstraction<IRestartReviewStepUseCase>(
    "Workflows/RestartReviewStepUseCase"
);

export namespace RestartReviewStepUseCase {
    export type Interface = IRestartReviewStepUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Review, UseCaseError>>;
    export type Params = RestartReviewStepUseCaseParams;
}
