import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewWithAssignmentsAndViewerFlags } from "@webiny/workflows/api/domain/assignment/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import type { ReviewTargetNotFoundError } from "@webiny/workflows/api/domain/review/errors.js";
import type { GetTargetReviewUseCase } from "@webiny/workflows/api/features/review/GetTargetReview/index.js";
import type { ListReviewAssignmentsUseCase } from "@webiny/workflows/api/features/assignment/ListReviewAssignments/index.js";

export interface GetCmsEntryTargetReviewInput {
    model: string;
    targetRevisionId: string;
}

export interface IGetCmsEntryTargetReviewUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetNotFound: ReviewTargetNotFoundError;
    persistence: ReviewPersistenceError;
    get: GetTargetReviewUseCase.Error;
    assignments: ListReviewAssignmentsUseCase.Error;
}

type UseCaseError =
    IGetCmsEntryTargetReviewUseCaseErrors[keyof IGetCmsEntryTargetReviewUseCaseErrors];

export interface IGetCmsEntryTargetReviewUseCase {
    execute(
        input: GetCmsEntryTargetReviewInput
    ): Promise<Result<ReviewWithAssignmentsAndViewerFlags | null, UseCaseError>>;
}

export const GetCmsEntryTargetReviewUseCase = createAbstraction<IGetCmsEntryTargetReviewUseCase>(
    "GetCmsEntryTargetReviewUseCase"
);

export namespace GetCmsEntryTargetReviewUseCase {
    export type Interface = IGetCmsEntryTargetReviewUseCase;
    export type Input = GetCmsEntryTargetReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewWithAssignmentsAndViewerFlags | null, UseCaseError>>;
}
