import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Workflow } from "@webiny/workflows/api/domain/workflow/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { GetWorkflowUseCase } from "@webiny/workflows/api/features/workflow/GetWorkflow/index.js";

export interface GetWebsiteBuilderPageWorkflowInput {
    id: string;
}

export interface IGetWebsiteBuilderPageWorkflowUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    get: GetWorkflowUseCase.Error;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowPersistenceError;
}

type UseCaseError =
    IGetWebsiteBuilderPageWorkflowUseCaseErrors[keyof IGetWebsiteBuilderPageWorkflowUseCaseErrors];

export interface IGetWebsiteBuilderPageWorkflowUseCase {
    execute(input: GetWebsiteBuilderPageWorkflowInput): Promise<Result<Workflow, UseCaseError>>;
}

export const GetWebsiteBuilderPageWorkflowUseCase =
    createAbstraction<IGetWebsiteBuilderPageWorkflowUseCase>(
        "GetWebsiteBuilderPageWorkflowUseCase"
    );

export namespace GetWebsiteBuilderPageWorkflowUseCase {
    export type Interface = IGetWebsiteBuilderPageWorkflowUseCase;
    export type Input = GetWebsiteBuilderPageWorkflowInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Workflow, UseCaseError>>;
}
