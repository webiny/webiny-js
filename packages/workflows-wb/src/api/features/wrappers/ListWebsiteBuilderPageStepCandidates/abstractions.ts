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

export interface ListWebsiteBuilderPageStepCandidatesInput {
    workflowId: string;
    stepId: string;
    targetId: string;
    targetRevisionId: string;
}

export interface IListWebsiteBuilderPageStepCandidatesUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    targetNotFound: ReviewTargetNotFoundError;
    persistence: ReviewPersistenceError;
    workflow: GetWorkflowUseCase.Error;
    workflowNotFound: WorkflowNotFoundError;
    candidates: ListStepCandidatesUseCase.Error;
}

type UseCaseError =
    IListWebsiteBuilderPageStepCandidatesUseCaseErrors[keyof IListWebsiteBuilderPageStepCandidatesUseCaseErrors];

export interface IListWebsiteBuilderPageStepCandidatesUseCase {
    execute(
        input: ListWebsiteBuilderPageStepCandidatesInput
    ): Promise<Result<StepCandidate[], UseCaseError>>;
}

export const ListWebsiteBuilderPageStepCandidatesUseCase =
    createAbstraction<IListWebsiteBuilderPageStepCandidatesUseCase>(
        "ListWebsiteBuilderPageStepCandidatesUseCase"
    );

export namespace ListWebsiteBuilderPageStepCandidatesUseCase {
    export type Interface = IListWebsiteBuilderPageStepCandidatesUseCase;
    export type Input = ListWebsiteBuilderPageStepCandidatesInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<StepCandidate[], UseCaseError>>;
}
