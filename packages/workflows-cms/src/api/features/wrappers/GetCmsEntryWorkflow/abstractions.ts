import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Workflow } from "@webiny/workflows/api/domain/workflow/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";

export interface GetCmsEntryWorkflowInput {
    id: string;
}

export interface IGetCmsEntryWorkflowUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    get: GetWorkflowUseCase.Error;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowPersistenceError;
}

type UseCaseError = IGetCmsEntryWorkflowUseCaseErrors[keyof IGetCmsEntryWorkflowUseCaseErrors];

export interface IGetCmsEntryWorkflowUseCase {
    execute(input: GetCmsEntryWorkflowInput): Promise<Result<Workflow, UseCaseError>>;
}

export const GetCmsEntryWorkflowUseCase = createAbstraction<IGetCmsEntryWorkflowUseCase>(
    "GetCmsEntryWorkflowUseCase"
);

export namespace GetCmsEntryWorkflowUseCase {
    export type Interface = IGetCmsEntryWorkflowUseCase;
    export type Input = GetCmsEntryWorkflowInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Workflow, UseCaseError>>;
}
