import { createAbstraction, type Result } from "@webiny/feature/api";
import type { Actor, ReviewData } from "~/api/domain/review/types.js";
import type {
    ReviewAlreadyOwnerError,
    ReviewInvalidStateError,
    ReviewNotFoundError,
    ReviewPersistenceError,
    ReviewReassignTargetInvalidError,
    ReviewRequesterCannotReviewError,
    ReviewStepNotCurrentError,
    ReviewStepNotReassignableError,
    ReviewTargetSyncError
} from "~/api/domain/review/errors.js";
import type { RoutingDependencyError } from "~/api/domain/routing/errors.js";

export interface ReassignReviewStepInput {
    reviewId: string;
    stepId: string;
    userId: string;
    actor: Actor;
}

export interface IReassignReviewStepUseCaseErrors {
    notFound: ReviewNotFoundError;
    persistence: ReviewPersistenceError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    stepNotReassignable: ReviewStepNotReassignableError;
    alreadyOwner: ReviewAlreadyOwnerError;
    targetInvalid: ReviewReassignTargetInvalidError;
    requesterCannotReview: ReviewRequesterCannotReviewError;
    routing: RoutingDependencyError;
    targetSync: ReviewTargetSyncError;
}

type UseCaseError = IReassignReviewStepUseCaseErrors[keyof IReassignReviewStepUseCaseErrors];

export interface IReassignReviewStepUseCase {
    execute(input: ReassignReviewStepInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const ReassignReviewStepUseCase = createAbstraction<IReassignReviewStepUseCase>(
    "ReassignReviewStepUseCase"
);

export namespace ReassignReviewStepUseCase {
    export type Interface = IReassignReviewStepUseCase;
    export type Input = ReassignReviewStepInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
