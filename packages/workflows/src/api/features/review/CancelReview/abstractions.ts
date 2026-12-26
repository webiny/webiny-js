import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewInvalidStateError } from "~/api/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/api/domain/review/errors.js";
import type { CancelReviewInput } from "../shared/types.js";

export interface ICancelReviewUseCaseErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    persistence: ReviewPersistenceError;
    targetSync: ReviewTargetSyncError;
}

type UseCaseError = ICancelReviewUseCaseErrors[keyof ICancelReviewUseCaseErrors];

export interface ICancelReviewUseCase {
    execute(input: CancelReviewInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const CancelReviewUseCase = createAbstraction<ICancelReviewUseCase>("CancelReviewUseCase");

export namespace CancelReviewUseCase {
    export type Interface = ICancelReviewUseCase;
    export type Input = CancelReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
