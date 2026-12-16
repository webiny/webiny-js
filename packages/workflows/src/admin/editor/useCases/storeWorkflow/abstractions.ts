import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowNotFoundError } from "~/admin/domain/workflow/errors.js";
import type { WorkflowConflictError } from "~/admin/domain/workflow/errors.js";
import type { WorkflowValidationError } from "~/admin/domain/workflow/errors.js";
import type { WorkflowPersistenceError } from "~/admin/domain/workflow/errors.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { StoreWorkflowParams } from "~/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { EditorWorkflow } from "~/admin/editor/domain/types.js";

export interface StoreWorkflowUseCaseParams extends StoreWorkflowParams {
    app: WorkflowAppKind;
}

export interface IStoreWorkflowErrors {
    notFound: WorkflowNotFoundError;
    conflict: WorkflowConflictError;
    validation: WorkflowValidationError;
    persistence: WorkflowPersistenceError;
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IStoreWorkflowErrors[keyof IStoreWorkflowErrors];

export interface IStoreWorkflowUseCase {
    execute(params: StoreWorkflowUseCaseParams): Promise<Result<EditorWorkflow, UseCaseError>>;
}

export const StoreWorkflowUseCase = createAbstraction<IStoreWorkflowUseCase>(
    "Workflows/StoreWorkflowUseCase"
);

export namespace StoreWorkflowUseCase {
    export type Interface = IStoreWorkflowUseCase;
    export type Params = StoreWorkflowUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<EditorWorkflow, UseCaseError>>;
}
