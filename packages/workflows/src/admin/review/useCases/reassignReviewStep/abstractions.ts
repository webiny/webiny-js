import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ReviewInvalidStateError } from "~/admin/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/admin/domain/review/errors.js";
import type { ReviewReassignTargetInvalidError } from "~/admin/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/admin/domain/review/errors.js";
import type { ReviewStepNotReassignableError } from "~/admin/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/admin/domain/review/errors.js";
import type { ReassignReviewGatewayParams } from "~/admin/review/gateway/params.js";
import type { Review } from "~/admin/review/domain/types.js";

export type ReassignReviewStepUseCaseParams = ReassignReviewGatewayParams;

export interface IReassignReviewStepErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    stepNotReassignable: ReviewStepNotReassignableError;
    reassignTargetInvalid: ReviewReassignTargetInvalidError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetSync: ReviewTargetSyncError;
    domain: DomainError;
}

type UseCaseError = IReassignReviewStepErrors[keyof IReassignReviewStepErrors];

/*
 * Gives a step to another reviewer. A failure is the failed `Result`: the API's error as a
 * `DomainError` with its code and data, recognized with `error.is(code)`.
 */
export interface IReassignReviewStepUseCase {
    execute(params: ReassignReviewStepUseCaseParams): Promise<Result<Review, UseCaseError>>;
}

export const ReassignReviewStepUseCase = createAbstraction<IReassignReviewStepUseCase>(
    "Workflows/ReassignReviewStepUseCase"
);

export namespace ReassignReviewStepUseCase {
    export type Interface = IReassignReviewStepUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Review, UseCaseError>>;
    export type Params = ReassignReviewStepUseCaseParams;
}
