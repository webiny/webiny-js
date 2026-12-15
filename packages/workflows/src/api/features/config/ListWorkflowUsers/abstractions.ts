import { createAbstraction, type Result } from "@webiny/feature/api";
import type { WorkflowUserList } from "~/api/domain/config/types.js";
import type { WorkflowLookupError, WorkflowValidationError } from "~/api/domain/workflow/errors.js";
import type {
    WorkflowsNotAuthenticatedError,
    WorkflowsNotAuthorizedError
} from "~/api/domain/permissions/errors.js";

export interface ListWorkflowUsersInput {
    search?: string | null;
    ids?: string[] | null;
    teamIds?: string[] | null;
    limit?: number | null;
}

export interface IListWorkflowUsersUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    validation: WorkflowValidationError;
    lookup: WorkflowLookupError;
}

type UseCaseError = IListWorkflowUsersUseCaseErrors[keyof IListWorkflowUsersUseCaseErrors];

export interface IListWorkflowUsersUseCase {
    execute(input?: ListWorkflowUsersInput): Promise<Result<WorkflowUserList, UseCaseError>>;
}

export const ListWorkflowUsersUseCase = createAbstraction<IListWorkflowUsersUseCase>(
    "ListWorkflowUsersUseCase"
);

export namespace ListWorkflowUsersUseCase {
    export type Interface = IListWorkflowUsersUseCase;
    export type Input = ListWorkflowUsersInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowUserList, UseCaseError>>;
}
