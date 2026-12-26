import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewInvalidStateError } from "~/api/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/api/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/api/domain/review/errors.js";

export interface RestartReviewStepInput {
    reviewId: string;
    stepId: string;
    actor: Actor;
}

export interface IRestartReviewStepUseCaseErrors {
    notFound: ReviewNotFoundError;
    persistence: ReviewPersistenceError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    targetSync: ReviewTargetSyncError;
}

type UseCaseError = IRestartReviewStepUseCaseErrors[keyof IRestartReviewStepUseCaseErrors];

export interface IRestartReviewStepUseCase {
    execute(input: RestartReviewStepInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const RestartReviewStepUseCase = createAbstraction<IRestartReviewStepUseCase>(
    "RestartReviewStepUseCase"
);

export namespace RestartReviewStepUseCase {
    export type Interface = IRestartReviewStepUseCase;
    export type Input = RestartReviewStepInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
