import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowAiToolInfo } from "~/api/domain/config/types.js";
import type { WorkflowLookupError } from "~/api/domain/workflow/errors.js";
import type { WorkflowsNotAuthenticatedError } from "~/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";

export interface IListWorkflowAiToolsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    lookup: WorkflowLookupError;
}

type UseCaseError = IListWorkflowAiToolsUseCaseErrors[keyof IListWorkflowAiToolsUseCaseErrors];

export interface IListWorkflowAiToolsUseCase {
    execute(): Promise<Result<WorkflowAiToolInfo[], UseCaseError>>;
}

export const ListWorkflowAiToolsUseCase = createAbstraction<IListWorkflowAiToolsUseCase>(
    "ListWorkflowAiToolsUseCase"
);

export namespace ListWorkflowAiToolsUseCase {
    export type Interface = IListWorkflowAiToolsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowAiToolInfo[], UseCaseError>>;
}
