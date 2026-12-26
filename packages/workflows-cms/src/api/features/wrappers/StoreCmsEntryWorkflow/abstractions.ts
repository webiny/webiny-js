import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Workflow } from "@webiny/workflows/api/domain/workflow/types.js";
import type { WorkflowValues } from "@webiny/workflows/api/domain/workflow/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { StoreWorkflowUseCase } from "@webiny/workflows/api/features/workflow/StoreWorkflow/index.js";

export interface StoreCmsEntryWorkflowInput {
    workflow: WorkflowValues;
    savedOn?: string | null;
}

export interface IStoreCmsEntryWorkflowUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowPersistenceError;
    store: StoreWorkflowUseCase.Error;
}

type UseCaseError = IStoreCmsEntryWorkflowUseCaseErrors[keyof IStoreCmsEntryWorkflowUseCaseErrors];

export interface IStoreCmsEntryWorkflowUseCase {
    execute(input: StoreCmsEntryWorkflowInput): Promise<Result<Workflow, UseCaseError>>;
}

export const StoreCmsEntryWorkflowUseCase = createAbstraction<IStoreCmsEntryWorkflowUseCase>(
    "StoreCmsEntryWorkflowUseCase"
);

export namespace StoreCmsEntryWorkflowUseCase {
    export type Interface = IStoreCmsEntryWorkflowUseCase;
    export type Input = StoreCmsEntryWorkflowInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Workflow, UseCaseError>>;
}
