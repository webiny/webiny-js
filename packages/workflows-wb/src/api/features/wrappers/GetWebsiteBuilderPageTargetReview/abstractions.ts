import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import type { GetTargetReviewUseCase } from "@webiny/workflows/api/features/review/GetTargetReview/index.js";
import type { ListReviewAssignmentsUseCase } from "@webiny/workflows/api/features/assignment/ListReviewAssignments/index.js";
import type { ReviewWithAssignmentsAndViewerFlags } from "@webiny/workflows/api/domain/assignment/types.js";

export interface GetWebsiteBuilderPageTargetReviewInput {
    targetRevisionId: string;
}

export interface IGetWebsiteBuilderPageTargetReviewUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: ReviewPersistenceError;
    get: GetTargetReviewUseCase.Error;
    assignments: ListReviewAssignmentsUseCase.Error;
}

type UseCaseError =
    IGetWebsiteBuilderPageTargetReviewUseCaseErrors[keyof IGetWebsiteBuilderPageTargetReviewUseCaseErrors];

export interface IGetWebsiteBuilderPageTargetReviewUseCase {
    execute(
        input: GetWebsiteBuilderPageTargetReviewInput
    ): Promise<Result<ReviewWithAssignmentsAndViewerFlags | null, UseCaseError>>;
}

export const GetWebsiteBuilderPageTargetReviewUseCase =
    createAbstraction<IGetWebsiteBuilderPageTargetReviewUseCase>(
        "GetWebsiteBuilderPageTargetReviewUseCase"
    );

export namespace GetWebsiteBuilderPageTargetReviewUseCase {
    export type Interface = IGetWebsiteBuilderPageTargetReviewUseCase;
    export type Input = GetWebsiteBuilderPageTargetReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewWithAssignmentsAndViewerFlags | null, UseCaseError>>;
}
