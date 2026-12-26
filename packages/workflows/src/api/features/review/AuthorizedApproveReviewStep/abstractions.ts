import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ApproveReviewStepUseCase } from "~/api/features/review/ApproveReviewStep/index.js";
import type { ReviewActionGuard } from "../ReviewActionGuard/index.js";

export interface AuthorizedApproveReviewStepInput {
    reviewId: string;
    stepId: string;
    comment?: string | null;
}

export interface IAuthorizedApproveReviewStepUseCaseErrors {
    guard: ReviewActionGuard.Error;
    approve: ApproveReviewStepUseCase.Error;
}

type UseCaseError =
    IAuthorizedApproveReviewStepUseCaseErrors[keyof IAuthorizedApproveReviewStepUseCaseErrors];

export interface IAuthorizedApproveReviewStepUseCase {
    execute(input: AuthorizedApproveReviewStepInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const AuthorizedApproveReviewStepUseCase =
    createAbstraction<IAuthorizedApproveReviewStepUseCase>("AuthorizedApproveReviewStepUseCase");

export namespace AuthorizedApproveReviewStepUseCase {
    export type Interface = IAuthorizedApproveReviewStepUseCase;
    export type Input = AuthorizedApproveReviewStepInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
