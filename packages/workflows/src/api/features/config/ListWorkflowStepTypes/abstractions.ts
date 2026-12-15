import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowStepTypeInfo } from "~/api/domain/config/types.js";
import type { WorkflowLookupError } from "~/api/domain/workflow/errors.js";
import type { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";
import type { WorkflowsNotAuthenticatedError } from "~/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";

export interface IListWorkflowStepTypesUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowPersistenceError;
    lookup: WorkflowLookupError;
}

type UseCaseError = IListWorkflowStepTypesUseCaseErrors[keyof IListWorkflowStepTypesUseCaseErrors];

export interface IListWorkflowStepTypesUseCase {
    execute(): Promise<Result<WorkflowStepTypeInfo[], UseCaseError>>;
}

export const ListWorkflowStepTypesUseCase = createAbstraction<IListWorkflowStepTypesUseCase>(
    "ListWorkflowStepTypesUseCase"
);

export namespace ListWorkflowStepTypesUseCase {
    export type Interface = IListWorkflowStepTypesUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowStepTypeInfo[], UseCaseError>>;
}
