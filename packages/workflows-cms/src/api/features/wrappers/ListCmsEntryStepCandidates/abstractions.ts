import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { StepCandidate } from "@webiny/workflows/api/domain/routing/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";
import type { ReviewTargetNotFoundError } from "@webiny/workflows/api/domain/review/errors.js";
import type { ListStepCandidatesUseCase } from "@webiny/workflows/api/features/routing/ListStepCandidates/index.js";
import type { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";
import type { WorkflowNotFoundError } from "@webiny/workflows/api/domain/workflow/errors.js";

export interface ListCmsEntryStepCandidatesInput {
    workflowId: string;
    stepId: string;
    model: string;
    targetId: string;
    targetRevisionId: string;
}

export interface IListCmsEntryStepCandidatesUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetNotFound: ReviewTargetNotFoundError;
    persistence: ReviewPersistenceError;
    workflow: GetWorkflowUseCase.Error;
    workflowNotFound: WorkflowNotFoundError;
    candidates: ListStepCandidatesUseCase.Error;
}

type UseCaseError =
    IListCmsEntryStepCandidatesUseCaseErrors[keyof IListCmsEntryStepCandidatesUseCaseErrors];

export interface IListCmsEntryStepCandidatesUseCase {
    execute(input: ListCmsEntryStepCandidatesInput): Promise<Result<StepCandidate[], UseCaseError>>;
}

export const ListCmsEntryStepCandidatesUseCase =
    createAbstraction<IListCmsEntryStepCandidatesUseCase>("ListCmsEntryStepCandidatesUseCase");

export namespace ListCmsEntryStepCandidatesUseCase {
    export type Interface = IListCmsEntryStepCandidatesUseCase;
    export type Input = ListCmsEntryStepCandidatesInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<StepCandidate[], UseCaseError>>;
}
