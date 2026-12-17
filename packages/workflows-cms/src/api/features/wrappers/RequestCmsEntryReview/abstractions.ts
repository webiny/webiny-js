import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewPick } from "@webiny/workflows/api/domain/review/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import type { ReviewTargetNotFoundError } from "@webiny/workflows/api/domain/review/errors.js";
import type { RequestReviewUseCase } from "@webiny/workflows/api/features/review/RequestReview/index.js";

export interface RequestCmsEntryReviewInput {
    model: string;
    targetId: string;
    targetRevisionId: string;
    picks?: ReviewPick[];
}

export interface IRequestCmsEntryReviewUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetNotFound: ReviewTargetNotFoundError;
    persistence: ReviewPersistenceError;
    request: RequestReviewUseCase.Error;
}

type UseCaseError = IRequestCmsEntryReviewUseCaseErrors[keyof IRequestCmsEntryReviewUseCaseErrors];

export interface IRequestCmsEntryReviewUseCase {
    execute(input: RequestCmsEntryReviewInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const RequestCmsEntryReviewUseCase = createAbstraction<IRequestCmsEntryReviewUseCase>(
    "RequestCmsEntryReviewUseCase"
);

export namespace RequestCmsEntryReviewUseCase {
    export type Interface = IRequestCmsEntryReviewUseCase;
    export type Input = RequestCmsEntryReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
