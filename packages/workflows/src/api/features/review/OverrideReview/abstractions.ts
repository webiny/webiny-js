import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/api/domain/review/errors.js";
import type { OverrideReviewInput } from "../shared/types.js";

export interface IOverrideReviewUseCaseErrors {
    notFound: ReviewNotFoundError;
    persistence: ReviewPersistenceError;
    targetSync: ReviewTargetSyncError;
}

type UseCaseError = IOverrideReviewUseCaseErrors[keyof IOverrideReviewUseCaseErrors];

export interface IOverrideReviewUseCase {
    execute(input: OverrideReviewInput): Promise<Result<ReviewData | null, UseCaseError>>;
}

export const OverrideReviewUseCase =
    createAbstraction<IOverrideReviewUseCase>("OverrideReviewUseCase");

export namespace OverrideReviewUseCase {
    export type Interface = IOverrideReviewUseCase;
    export type Input = OverrideReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData | null, UseCaseError>>;
}
