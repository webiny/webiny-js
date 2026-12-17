import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Workflow } from "@webiny/workflows/api/domain/workflow/types.js";
import type { WorkflowValues } from "@webiny/workflows/api/domain/workflow/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { StoreWorkflowUseCase } from "@webiny/workflows/api/features/workflow/StoreWorkflow/index.js";

export interface StoreWebsiteBuilderPageWorkflowInput {
    workflow: WorkflowValues;
    savedOn?: string | null;
}

export interface IStoreWebsiteBuilderPageWorkflowUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowPersistenceError;
    store: StoreWorkflowUseCase.Error;
}

type UseCaseError =
    IStoreWebsiteBuilderPageWorkflowUseCaseErrors[keyof IStoreWebsiteBuilderPageWorkflowUseCaseErrors];

export interface IStoreWebsiteBuilderPageWorkflowUseCase {
    execute(input: StoreWebsiteBuilderPageWorkflowInput): Promise<Result<Workflow, UseCaseError>>;
}

export const StoreWebsiteBuilderPageWorkflowUseCase =
    createAbstraction<IStoreWebsiteBuilderPageWorkflowUseCase>(
        "StoreWebsiteBuilderPageWorkflowUseCase"
    );

export namespace StoreWebsiteBuilderPageWorkflowUseCase {
    export type Interface = IStoreWebsiteBuilderPageWorkflowUseCase;
    export type Input = StoreWebsiteBuilderPageWorkflowInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Workflow, UseCaseError>>;
}
