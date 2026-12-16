import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";

export interface GetActiveTargetReviewInput {
    model: string;
    targetRevisionId: string;
}

export interface IGetActiveTargetReviewUseCaseErrors {
    persistence: ReviewPersistenceError;
}

type UseCaseError = IGetActiveTargetReviewUseCaseErrors[keyof IGetActiveTargetReviewUseCaseErrors];

export interface IGetActiveTargetReviewUseCase {
    execute(input: GetActiveTargetReviewInput): Promise<Result<ReviewData | null, UseCaseError>>;
}

export const GetActiveTargetReviewUseCase = createAbstraction<IGetActiveTargetReviewUseCase>(
    "GetActiveTargetReviewUseCase"
);

export namespace GetActiveTargetReviewUseCase {
    export type Interface = IGetActiveTargetReviewUseCase;
    export type Input = GetActiveTargetReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData | null, UseCaseError>>;
}
