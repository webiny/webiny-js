import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewState } from "~/shared/review/ReviewState.js";

export interface ListReviewsByTargetsInput {
    model: string;
    targetIds: string[];
    state?: ReviewState;
}

export interface IListReviewsByTargetsUseCaseErrors {
    persistence: ReviewPersistenceError;
}

type UseCaseError = IListReviewsByTargetsUseCaseErrors[keyof IListReviewsByTargetsUseCaseErrors];

export interface IListReviewsByTargetsUseCase {
    execute(input: ListReviewsByTargetsInput): Promise<Result<ReviewData[], UseCaseError>>;
}

export const ListReviewsByTargetsUseCase = createAbstraction<IListReviewsByTargetsUseCase>(
    "ListReviewsByTargetsUseCase"
);

export namespace ListReviewsByTargetsUseCase {
    export type Interface = IListReviewsByTargetsUseCase;
    export type Input = ListReviewsByTargetsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData[], UseCaseError>>;
}
