import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Workflow } from "@webiny/workflows/api/domain/workflow/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";

export interface IListWebsiteBuilderPageWorkflowsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    persistence: WorkflowPersistenceError;
    notAuthorized: WorkflowsNotAuthorizedError;
}

type UseCaseError =
    IListWebsiteBuilderPageWorkflowsUseCaseErrors[keyof IListWebsiteBuilderPageWorkflowsUseCaseErrors];

export interface IListWebsiteBuilderPageWorkflowsUseCase {
    execute(): Promise<Result<Workflow[], UseCaseError>>;
}

export const ListWebsiteBuilderPageWorkflowsUseCase =
    createAbstraction<IListWebsiteBuilderPageWorkflowsUseCase>(
        "ListWebsiteBuilderPageWorkflowsUseCase"
    );

export namespace ListWebsiteBuilderPageWorkflowsUseCase {
    export type Interface = IListWebsiteBuilderPageWorkflowsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Workflow[], UseCaseError>>;
}
