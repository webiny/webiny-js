import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import type { CancelReviewUseCase } from "~/api/features/review/CancelReview/index.js";
import type { ReviewActionGuard } from "../ReviewActionGuard/index.js";

export interface AuthorizedCancelReviewInput {
    reviewId: string;
}

export interface IAuthorizedCancelReviewUseCaseErrors {
    guard: ReviewActionGuard.Error;
    notAuthorized: WorkflowsNotAuthorizedError;
    cancel: CancelReviewUseCase.Error;
}

type UseCaseError =
    IAuthorizedCancelReviewUseCaseErrors[keyof IAuthorizedCancelReviewUseCaseErrors];

export interface IAuthorizedCancelReviewUseCase {
    execute(input: AuthorizedCancelReviewInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const AuthorizedCancelReviewUseCase = createAbstraction<IAuthorizedCancelReviewUseCase>(
    "AuthorizedCancelReviewUseCase"
);

export namespace AuthorizedCancelReviewUseCase {
    export type Interface = IAuthorizedCancelReviewUseCase;
    export type Input = AuthorizedCancelReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
