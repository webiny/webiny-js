import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { ReviewInvalidStateError } from "~/admin/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/admin/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/admin/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/admin/domain/review/errors.js";
import type { ReviewStepRef } from "~/admin/review/gateway/params.js";
import type { Review } from "~/admin/review/domain/types.js";

export type RestartReviewStepUseCaseParams = ReviewStepRef;

export interface IRestartReviewStepErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetSync: ReviewTargetSyncError;
    domain: DomainError;
}

type UseCaseError = IRestartReviewStepErrors[keyof IRestartReviewStepErrors];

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
