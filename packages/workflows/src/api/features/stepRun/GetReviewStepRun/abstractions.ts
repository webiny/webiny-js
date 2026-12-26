import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewStepRunInfo } from "~/api/domain/review/ReviewStepRunInfo.js";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewStepRunNotFoundError } from "~/api/domain/review/errors.js";

export interface GetReviewStepRunInput {
    reviewId: string;
    stepId: string;
    taskId: string;
}

export interface IGetReviewStepRunUseCaseErrors {
    notFound: ReviewNotFoundError;
    persistence: ReviewPersistenceError;
    stepRunNotFound: ReviewStepRunNotFoundError;
}

type UseCaseError = IGetReviewStepRunUseCaseErrors[keyof IGetReviewStepRunUseCaseErrors];

export interface IGetReviewStepRunUseCase {
    execute(input: GetReviewStepRunInput): Promise<Result<ReviewStepRunInfo | null, UseCaseError>>;
}

export const GetReviewStepRunUseCase =
    createAbstraction<IGetReviewStepRunUseCase>("GetReviewStepRunUseCase");

export namespace GetReviewStepRunUseCase {
    export type Interface = IGetReviewStepRunUseCase;
    export type Input = GetReviewStepRunInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewStepRunInfo | null, UseCaseError>>;
}
