import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { ReviewAlreadyActiveError } from "~/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/domain/review/errors.js";
import type { ReviewValidationError } from "~/domain/review/errors.js";
import type { ReviewWorkflowNotFoundError } from "~/domain/review/errors.js";
import type { RequestReviewParams } from "~/review/appGateway/IReviewAppGateway.js";
import type { Review } from "~/review/domain/types.js";

export interface IRequestReviewErrors {
    alreadyActive: ReviewAlreadyActiveError;
    workflowNotFound: ReviewWorkflowNotFoundError;
    validation: ReviewValidationError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetSync: ReviewTargetSyncError;
    gateway: GatewayError;
}

type UseCaseError = IRequestReviewErrors[keyof IRequestReviewErrors];

/*
 * Starts a review of a content revision. A failure is the failed `Result`: the API's error as a
 * `GatewayError` with its code and data, recognized with `error.is(code)`.
 */
export interface IRequestReviewUseCase {
    execute(params: RequestReviewParams): Promise<Result<Review, UseCaseError>>;
}

export const RequestReviewUseCase = createAbstraction<IRequestReviewUseCase>(
    "Workflows/RequestReviewUseCase"
);

export namespace RequestReviewUseCase {
    export type Interface = IRequestReviewUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Review, UseCaseError>>;
    export type Params = RequestReviewParams;
}
