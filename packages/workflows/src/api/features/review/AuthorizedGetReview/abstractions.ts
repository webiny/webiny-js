import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewWithAssignmentsAndViewerFlags } from "~/api/domain/assignment/types.js";
import type { ListReviewAssignmentsUseCase } from "~/api/features/assignment/ListReviewAssignments/index.js";
import type { ReviewActionGuard } from "../ReviewActionGuard/index.js";

export interface AuthorizedGetReviewInput {
    id: string;
}

export interface IAuthorizedGetReviewUseCaseErrors {
    guard: ReviewActionGuard.Error;
    assignments: ListReviewAssignmentsUseCase.Error;
}

type UseCaseError = IAuthorizedGetReviewUseCaseErrors[keyof IAuthorizedGetReviewUseCaseErrors];

export interface IAuthorizedGetReviewUseCase {
    execute(
        input: AuthorizedGetReviewInput
    ): Promise<Result<ReviewWithAssignmentsAndViewerFlags, UseCaseError>>;
}

export const AuthorizedGetReviewUseCase = createAbstraction<IAuthorizedGetReviewUseCase>(
    "AuthorizedGetReviewUseCase"
);

export namespace AuthorizedGetReviewUseCase {
    export type Interface = IAuthorizedGetReviewUseCase;
    export type Input = AuthorizedGetReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewWithAssignmentsAndViewerFlags, UseCaseError>>;
}
