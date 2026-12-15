import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";

export interface GetReviewInput {
    id: string;
}

export interface IGetReviewUseCaseErrors {
    notFound: ReviewNotFoundError;
    persistence: ReviewPersistenceError;
}

type UseCaseError = IGetReviewUseCaseErrors[keyof IGetReviewUseCaseErrors];

export interface IGetReviewUseCase {
    execute(input: GetReviewInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const GetReviewUseCase = createAbstraction<IGetReviewUseCase>("GetReviewUseCase");

export namespace GetReviewUseCase {
    export type Interface = IGetReviewUseCase;
    export type Input = GetReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
