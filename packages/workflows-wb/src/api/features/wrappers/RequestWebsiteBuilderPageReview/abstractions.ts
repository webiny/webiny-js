import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewPick } from "@webiny/workflows/api/domain/review/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import type { ReviewTargetNotFoundError } from "@webiny/workflows/api/domain/review/errors.js";
import type { RequestReviewUseCase } from "@webiny/workflows/api/features/review/RequestReview/index.js";

export interface RequestWebsiteBuilderPageReviewInput {
    targetId: string;
    targetRevisionId: string;
    picks?: ReviewPick[];
}

export interface IRequestWebsiteBuilderPageReviewUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetNotFound: ReviewTargetNotFoundError;
    persistence: ReviewPersistenceError;
    request: RequestReviewUseCase.Error;
}

type UseCaseError =
    IRequestWebsiteBuilderPageReviewUseCaseErrors[keyof IRequestWebsiteBuilderPageReviewUseCaseErrors];

export interface IRequestWebsiteBuilderPageReviewUseCase {
    execute(input: RequestWebsiteBuilderPageReviewInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const RequestWebsiteBuilderPageReviewUseCase =
    createAbstraction<IRequestWebsiteBuilderPageReviewUseCase>(
        "RequestWebsiteBuilderPageReviewUseCase"
    );

export namespace RequestWebsiteBuilderPageReviewUseCase {
    export type Interface = IRequestWebsiteBuilderPageReviewUseCase;
    export type Input = RequestWebsiteBuilderPageReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
