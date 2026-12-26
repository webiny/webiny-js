import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";

export interface IListReviewedModelsUseCaseErrors {
    persistence: ReviewPersistenceError;
}

type UseCaseError = IListReviewedModelsUseCaseErrors[keyof IListReviewedModelsUseCaseErrors];

export interface IListReviewedModelsUseCase {
    execute(): Promise<Result<string[], UseCaseError>>;
}

export const ListReviewedModelsUseCase = createAbstraction<IListReviewedModelsUseCase>(
    "ListReviewedModelsUseCase"
);

export namespace ListReviewedModelsUseCase {
    export type Interface = IListReviewedModelsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<string[], UseCaseError>>;
}
