import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";

export interface DeleteTargetReviewsInput {
    model: string;
    targetIds: string[];
    targetRevisionId?: string | null;
}

export interface DeleteTargetReviewsResult {
    deletedReviewIds: string[];
}

export interface IDeleteTargetReviewsUseCaseErrors {
    persistence: ReviewPersistenceError;
}

type UseCaseError = IDeleteTargetReviewsUseCaseErrors[keyof IDeleteTargetReviewsUseCaseErrors];

export interface IDeleteTargetReviewsUseCase {
    execute(
        input: DeleteTargetReviewsInput
    ): Promise<Result<DeleteTargetReviewsResult, UseCaseError>>;
}

export const DeleteTargetReviewsUseCase = createAbstraction<IDeleteTargetReviewsUseCase>(
    "DeleteTargetReviewsUseCase"
);

export namespace DeleteTargetReviewsUseCase {
    export type Interface = IDeleteTargetReviewsUseCase;
    export type Input = DeleteTargetReviewsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<DeleteTargetReviewsResult, UseCaseError>>;
}
