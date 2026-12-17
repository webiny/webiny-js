import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";

export interface GetTargetReviewInput {
    model: string;
    targetRevisionId: string;
}

export interface IGetTargetReviewUseCaseErrors {
    persistence: ReviewPersistenceError;
}

type UseCaseError = IGetTargetReviewUseCaseErrors[keyof IGetTargetReviewUseCaseErrors];

export interface IGetTargetReviewUseCase {
    execute(input: GetTargetReviewInput): Promise<Result<ReviewData | null, UseCaseError>>;
}

export const GetTargetReviewUseCase =
    createAbstraction<IGetTargetReviewUseCase>("GetTargetReviewUseCase");

export namespace GetTargetReviewUseCase {
    export type Interface = IGetTargetReviewUseCase;
    export type Input = GetTargetReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData | null, UseCaseError>>;
}
