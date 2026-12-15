import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { StartReviewStepUseCase } from "~/api/features/review/StartReviewStep/index.js";
import type { ReviewActionGuard } from "../ReviewActionGuard/index.js";

export interface AuthorizedStartReviewStepInput {
    reviewId: string;
    stepId: string;
}

export interface IAuthorizedStartReviewStepUseCaseErrors {
    guard: ReviewActionGuard.Error;
    start: StartReviewStepUseCase.Error;
}

type UseCaseError =
    IAuthorizedStartReviewStepUseCaseErrors[keyof IAuthorizedStartReviewStepUseCaseErrors];

export interface IAuthorizedStartReviewStepUseCase {
    execute(input: AuthorizedStartReviewStepInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const AuthorizedStartReviewStepUseCase =
    createAbstraction<IAuthorizedStartReviewStepUseCase>("AuthorizedStartReviewStepUseCase");

export namespace AuthorizedStartReviewStepUseCase {
    export type Interface = IAuthorizedStartReviewStepUseCase;
    export type Input = AuthorizedStartReviewStepInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
