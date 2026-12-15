import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewActorNotUserError } from "~/api/domain/review/errors.js";
import type { ReviewAlreadyOwnerError } from "~/api/domain/review/errors.js";
import type { ReviewInvalidStateError } from "~/api/domain/review/errors.js";
import type { ReviewNotCandidateError } from "~/api/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewRequesterCannotReviewError } from "~/api/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/api/domain/review/errors.js";
import type { ReviewStepNotTakeableError } from "~/api/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/api/domain/review/errors.js";
import type { ReviewActorInput } from "../shared/types.js";

export interface ITakeOverReviewStepUseCaseErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    actorNotUser: ReviewActorNotUserError;
    requesterCannotReview: ReviewRequesterCannotReviewError;
    notCandidate: ReviewNotCandidateError;
    alreadyOwner: ReviewAlreadyOwnerError;
    stepNotTakeable: ReviewStepNotTakeableError;
    persistence: ReviewPersistenceError;
    targetSync: ReviewTargetSyncError;
}

export interface TakeOverReviewStepInput extends ReviewActorInput {
    notifyPreviousOwner?: boolean;
}

type UseCaseError = ITakeOverReviewStepUseCaseErrors[keyof ITakeOverReviewStepUseCaseErrors];

export interface ITakeOverReviewStepUseCase {
    execute(input: TakeOverReviewStepInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const TakeOverReviewStepUseCase = createAbstraction<ITakeOverReviewStepUseCase>(
    "TakeOverReviewStepUseCase"
);

export namespace TakeOverReviewStepUseCase {
    export type Interface = ITakeOverReviewStepUseCase;
    export type Input = TakeOverReviewStepInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
