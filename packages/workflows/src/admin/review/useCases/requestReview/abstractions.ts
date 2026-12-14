import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ReviewAlreadyActiveError } from "~/admin/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/admin/domain/review/errors.js";
import type { ReviewValidationError } from "~/admin/domain/review/errors.js";
import type { ReviewWorkflowNotFoundError } from "~/admin/domain/review/errors.js";
import type { RequestReviewParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { Review } from "~/admin/review/domain/types.js";

export interface IRequestReviewErrors {
    alreadyActive: ReviewAlreadyActiveError;
    workflowNotFound: ReviewWorkflowNotFoundError;
    validation: ReviewValidationError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetSync: ReviewTargetSyncError;
    domain: DomainError;
}

type UseCaseError = IRequestReviewErrors[keyof IRequestReviewErrors];

/*
 * Starts a review of a content revision. A failure is the failed `Result`: the API's error as a
 * `DomainError` with its code and data, recognized with `error.is(code)`.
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
