import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { TakeOverReviewStepUseCase } from "~/api/features/review/TakeOverReviewStep/index.js";
import type { ReviewActionGuard } from "../ReviewActionGuard/index.js";

export interface AuthorizedTakeOverReviewStepInput {
    reviewId: string;
    stepId: string;
    notifyPreviousOwner?: boolean;
}

export interface IAuthorizedTakeOverReviewStepUseCaseErrors {
    guard: ReviewActionGuard.Error;
    takeOver: TakeOverReviewStepUseCase.Error;
}

type UseCaseError =
    IAuthorizedTakeOverReviewStepUseCaseErrors[keyof IAuthorizedTakeOverReviewStepUseCaseErrors];

export interface IAuthorizedTakeOverReviewStepUseCase {
    execute(input: AuthorizedTakeOverReviewStepInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const AuthorizedTakeOverReviewStepUseCase =
    createAbstraction<IAuthorizedTakeOverReviewStepUseCase>("AuthorizedTakeOverReviewStepUseCase");

export namespace AuthorizedTakeOverReviewStepUseCase {
    export type Interface = IAuthorizedTakeOverReviewStepUseCase;
    export type Input = AuthorizedTakeOverReviewStepInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
