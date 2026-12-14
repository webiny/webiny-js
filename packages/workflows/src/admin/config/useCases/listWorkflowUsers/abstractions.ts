import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowUserList } from "~/admin/editor/domain/types.js";
import type { ListUsersParams } from "~/admin/config/gateway/IWorkflowConfigGateway.js";

export interface IListWorkflowUsersErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListWorkflowUsersErrors[keyof IListWorkflowUsersErrors];

/*
 * Looks users up by search, by ids or by teams; ids the server does not know come back in
 * `missingIds`. Used by the editor and the settings page (R317). A failure is the failed `Result`:
 * the API's error as a `DomainError` with its code and data.
 */
export interface IListWorkflowUsersUseCase {
    execute(params: ListUsersParams): Promise<Result<WorkflowUserList, UseCaseError>>;
}

export const ListWorkflowUsersUseCase = createAbstraction<IListWorkflowUsersUseCase>(
    "Workflows/ListWorkflowUsersUseCase"
);

export namespace ListWorkflowUsersUseCase {
    export type Interface = IListWorkflowUsersUseCase;
    export type Params = ListUsersParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowUserList, UseCaseError>>;
}
