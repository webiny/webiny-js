import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Workflow } from "@webiny/workflows/api/domain/workflow/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";
import type { DeleteWorkflowUseCase } from "@webiny/workflows/api/features/workflow/DeleteWorkflow/index.js";

export interface DeleteCmsEntryWorkflowInput {
    id: string;
}

export interface IDeleteCmsEntryWorkflowUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowPersistenceError;
    get: GetWorkflowUseCase.Error;
    delete: DeleteWorkflowUseCase.Error;
}

type UseCaseError =
    IDeleteCmsEntryWorkflowUseCaseErrors[keyof IDeleteCmsEntryWorkflowUseCaseErrors];

export interface IDeleteCmsEntryWorkflowUseCase {
    execute(input: DeleteCmsEntryWorkflowInput): Promise<Result<Workflow, UseCaseError>>;
}

export const DeleteCmsEntryWorkflowUseCase = createAbstraction<IDeleteCmsEntryWorkflowUseCase>(
    "DeleteCmsEntryWorkflowUseCase"
);

export namespace DeleteCmsEntryWorkflowUseCase {
    export type Interface = IDeleteCmsEntryWorkflowUseCase;
    export type Input = DeleteCmsEntryWorkflowInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Workflow, UseCaseError>>;
}
