import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewState } from "~/shared/review/ReviewState.js";

export interface ListTargetReviewsInput {
    model: string;
    targetId: string;
    targetRevisionId?: string;
    state?: ReviewState;
}

export interface IListTargetReviewsUseCaseErrors {
    persistence: ReviewPersistenceError;
}

type UseCaseError = IListTargetReviewsUseCaseErrors[keyof IListTargetReviewsUseCaseErrors];

export interface IListTargetReviewsUseCase {
    execute(input: ListTargetReviewsInput): Promise<Result<ReviewData[], UseCaseError>>;
}

export const ListTargetReviewsUseCase = createAbstraction<IListTargetReviewsUseCase>(
    "ListTargetReviewsUseCase"
);

export namespace ListTargetReviewsUseCase {
    export type Interface = IListTargetReviewsUseCase;
    export type Input = ListTargetReviewsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData[], UseCaseError>>;
}
