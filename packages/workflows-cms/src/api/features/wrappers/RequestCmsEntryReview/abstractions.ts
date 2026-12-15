import { createAbstraction, type Result } from "@webiny/feature/api";
import type { ReviewData, ReviewPick } from "@webiny/workflows/api/domain/review/types.js";
import type {
    WorkflowsNotAuthenticatedError,
    WorkflowsNotAuthorizedError
} from "@webiny/workflows/api/domain/permissions/errors.js";
import type {
    ReviewPersistenceError,
    ReviewTargetNotFoundError
} from "@webiny/workflows/api/domain/review/errors.js";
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
