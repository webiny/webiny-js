import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/domain/review/types.js";
import type { ReviewInvalidStateError } from "~/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/domain/review/errors.js";
import type { ReviewNotOwnerError } from "~/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/domain/review/errors.js";
import type { ReviewDecisionInput } from "../shared/types.js";

export interface IApproveReviewStepUseCaseErrors {
    notFound: ReviewNotFoundError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    notOwner: ReviewNotOwnerError;
    persistence: ReviewPersistenceError;
    targetSync: ReviewTargetSyncError;
}

type UseCaseError = IApproveReviewStepUseCaseErrors[keyof IApproveReviewStepUseCaseErrors];

export interface IApproveReviewStepUseCase {
    execute(input: ReviewDecisionInput): Promise<Result<ReviewData, UseCaseError>>;
}

/** The owner approves the current step; the next step is reached, or the review is approved. */
export const ApproveReviewStepUseCase = createAbstraction<IApproveReviewStepUseCase>(
    "ApproveReviewStepUseCase"
);

export namespace ApproveReviewStepUseCase {
    export type Interface = IApproveReviewStepUseCase;
    export type Input = ReviewDecisionInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
