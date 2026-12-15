import { createAbstraction, type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewNotFoundError, ReviewPersistenceError } from "~/api/domain/review/errors.js";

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

/**
 * Get one review. Internal (D132): no read check; the app wrapper checks target access and adds
 * the viewer flags (`ReviewViewerPolicy.flagsFor`).
 */
export const GetReviewUseCase = createAbstraction<IGetReviewUseCase>("GetReviewUseCase");

export namespace GetReviewUseCase {
    export type Interface = IGetReviewUseCase;
    export type Input = GetReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
