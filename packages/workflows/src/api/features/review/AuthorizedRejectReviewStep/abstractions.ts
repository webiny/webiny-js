import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { RejectReviewStepUseCase } from "~/api/features/review/RejectReviewStep/index.js";
import type { ReviewActionGuard } from "../ReviewActionGuard/index.js";

export interface AuthorizedRejectReviewStepInput {
    reviewId: string;
    stepId: string;
    comment?: string | null;
}

export interface IAuthorizedRejectReviewStepUseCaseErrors {
    guard: ReviewActionGuard.Error;
    reject: RejectReviewStepUseCase.Error;
}

type UseCaseError =
    IAuthorizedRejectReviewStepUseCaseErrors[keyof IAuthorizedRejectReviewStepUseCaseErrors];

export interface IAuthorizedRejectReviewStepUseCase {
    execute(input: AuthorizedRejectReviewStepInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const AuthorizedRejectReviewStepUseCase =
    createAbstraction<IAuthorizedRejectReviewStepUseCase>("AuthorizedRejectReviewStepUseCase");

export namespace AuthorizedRejectReviewStepUseCase {
    export type Interface = IAuthorizedRejectReviewStepUseCase;
    export type Input = AuthorizedRejectReviewStepInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
