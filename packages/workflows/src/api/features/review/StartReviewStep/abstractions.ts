import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewActorNotUserError } from "~/api/domain/review/errors.js";
import type { ReviewInvalidStateError } from "~/api/domain/review/errors.js";
import type { ReviewNotCandidateError } from "~/api/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewRequesterCannotReviewError } from "~/api/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/api/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/api/domain/review/errors.js";
import type { ReviewActorInput } from "../shared/types.js";

export interface IStartReviewStepUseCaseErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    actorNotUser: ReviewActorNotUserError;
    requesterCannotReview: ReviewRequesterCannotReviewError;
    notCandidate: ReviewNotCandidateError;
    persistence: ReviewPersistenceError;
    targetSync: ReviewTargetSyncError;
}

type UseCaseError = IStartReviewStepUseCaseErrors[keyof IStartReviewStepUseCaseErrors];

export interface IStartReviewStepUseCase {
    execute(input: ReviewActorInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const StartReviewStepUseCase =
    createAbstraction<IStartReviewStepUseCase>("StartReviewStepUseCase");

export namespace StartReviewStepUseCase {
    export type Interface = IStartReviewStepUseCase;
    export type Input = ReviewActorInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
