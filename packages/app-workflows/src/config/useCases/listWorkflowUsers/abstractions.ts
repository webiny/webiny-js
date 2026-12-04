import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { WorkflowUserList } from "~/editor/domain/types.js";
import type { ListUsersParams } from "~/config/gateway/IWorkflowConfigGateway.js";

export interface IListWorkflowUsersErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListWorkflowUsersErrors[keyof IListWorkflowUsersErrors];

/*
 * Looks users up by search, by ids or by teams; ids the server does not know come back in
 * `missingIds`. Used by the editor and the settings page (R317). A failure is the failed `Result`:
 * the API's error as a `GatewayError` with its code and data.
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
