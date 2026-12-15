import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Workflow } from "@webiny/workflows/api/domain/workflow/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";
import type { DeleteWorkflowUseCase } from "@webiny/workflows/api/features/workflow/DeleteWorkflow/index.js";

export interface DeleteWebsiteBuilderPageWorkflowInput {
    id: string;
}

export interface IDeleteWebsiteBuilderPageWorkflowUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowPersistenceError;
    get: GetWorkflowUseCase.Error;
    delete: DeleteWorkflowUseCase.Error;
}

type UseCaseError =
    IDeleteWebsiteBuilderPageWorkflowUseCaseErrors[keyof IDeleteWebsiteBuilderPageWorkflowUseCaseErrors];

export interface IDeleteWebsiteBuilderPageWorkflowUseCase {
    execute(input: DeleteWebsiteBuilderPageWorkflowInput): Promise<Result<Workflow, UseCaseError>>;
}

export const DeleteWebsiteBuilderPageWorkflowUseCase =
    createAbstraction<IDeleteWebsiteBuilderPageWorkflowUseCase>(
        "DeleteWebsiteBuilderPageWorkflowUseCase"
    );

export namespace DeleteWebsiteBuilderPageWorkflowUseCase {
    export type Interface = IDeleteWebsiteBuilderPageWorkflowUseCase;
    export type Input = DeleteWebsiteBuilderPageWorkflowInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Workflow, UseCaseError>>;
}
