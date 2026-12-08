import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/domain/review/types.js";
import type { ReviewNotFoundError } from "~/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/domain/review/errors.js";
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

/**
 * Mark the active review of a force published target as overridden. Returns `null` when nothing
 * changed: no active review, or one that cannot be overridden.
 */
export const OverrideReviewUseCase =
    createAbstraction<IOverrideReviewUseCase>("OverrideReviewUseCase");

export namespace OverrideReviewUseCase {
    export type Interface = IOverrideReviewUseCase;
    export type Input = OverrideReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData | null, UseCaseError>>;
}
