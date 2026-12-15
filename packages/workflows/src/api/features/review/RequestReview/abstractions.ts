import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewPick } from "~/api/domain/review/types.js";
import type { ReviewAlreadyActiveError } from "~/api/domain/review/errors.js";
import type { ReviewInvalidStateError } from "~/api/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/api/domain/review/errors.js";
import type { ReviewTargetNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewTargetSyncError } from "~/api/domain/review/errors.js";
import type { ReviewValidationError } from "~/api/domain/review/errors.js";
import type { ReviewWorkflowNotFoundError } from "~/api/domain/review/errors.js";

export interface RequestReviewInput {
    model: string;
    targetId: string;
    targetRevisionId: string;
    picks?: ReviewPick[];
    actor: Actor;
}

export interface IRequestReviewUseCaseErrors {
    workflowNotFound: ReviewWorkflowNotFoundError;
    alreadyActive: ReviewAlreadyActiveError;
    targetNotFound: ReviewTargetNotFoundError;
    validation: ReviewValidationError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    notFound: ReviewNotFoundError;
    persistence: ReviewPersistenceError;
    targetSync: ReviewTargetSyncError;
}

type UseCaseError = IRequestReviewUseCaseErrors[keyof IRequestReviewUseCaseErrors];

export interface IRequestReviewUseCase {
    execute(input: RequestReviewInput): Promise<Result<ReviewData, UseCaseError>>;
}

export const RequestReviewUseCase =
    createAbstraction<IRequestReviewUseCase>("RequestReviewUseCase");

export namespace RequestReviewUseCase {
    export type Interface = IRequestReviewUseCase;
    export type Input = RequestReviewInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewData, UseCaseError>>;
}
