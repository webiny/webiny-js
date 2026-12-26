import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { StepCandidate } from "~/api/domain/routing/types.js";
import type { RoutingDependencyError } from "~/api/domain/routing/errors.js";
import type { ReviewInvalidStateError } from "~/api/domain/review/errors.js";
import type { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewStepNotCurrentError } from "~/api/domain/review/errors.js";
import type { ReviewStepNotReassignableError } from "~/api/domain/review/errors.js";
import type { ReviewValidationError } from "~/api/domain/review/errors.js";
import type { WorkflowNotFoundError } from "~/api/domain/workflow/errors.js";
import type { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";

export interface ListRequestStepCandidatesInput {
    workflowId: string;
    stepId: string;
    model: string;
    targetId: string;
    targetRevisionId: string;
    requesterId: string;
}

export interface ListReviewStepCandidatesInput {
    reviewId: string;
    stepId: string;
}

export type ListStepCandidatesInput =
    | ListRequestStepCandidatesInput
    | ListReviewStepCandidatesInput;

export interface IListStepCandidatesUseCaseErrors {
    workflowNotFound: WorkflowNotFoundError;
    workflowPersistence: WorkflowPersistenceError;
    reviewNotFound: ReviewNotFoundError;
    reviewPersistence: ReviewPersistenceError;
    validation: ReviewValidationError;
    invalidState: ReviewInvalidStateError;
    stepNotCurrent: ReviewStepNotCurrentError;
    stepNotReassignable: ReviewStepNotReassignableError;
    routing: RoutingDependencyError;
}

type UseCaseError = IListStepCandidatesUseCaseErrors[keyof IListStepCandidatesUseCaseErrors];

export interface IListStepCandidatesUseCase {
    execute(input: ListStepCandidatesInput): Promise<Result<StepCandidate[], UseCaseError>>;
}

export const ListStepCandidatesUseCase = createAbstraction<IListStepCandidatesUseCase>(
    "ListStepCandidatesUseCase"
);

export namespace ListStepCandidatesUseCase {
    export type Interface = IListStepCandidatesUseCase;
    export type Input = ListStepCandidatesInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<StepCandidate[], UseCaseError>>;
}
