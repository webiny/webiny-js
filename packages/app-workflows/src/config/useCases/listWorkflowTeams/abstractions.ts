import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { WorkflowTeamList } from "~/editor/domain/types.js";
import type { ListTeamsParams } from "~/config/gateway/IWorkflowConfigGateway.js";

export interface IListWorkflowTeamsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListWorkflowTeamsErrors[keyof IListWorkflowTeamsErrors];

/*
 * Looks teams up by search or by ids; ids the server does not know come back in `missingIds`. A
 * failure is the failed `Result`: the API's error as a `GatewayError` with its code and data.
 */
export interface IListWorkflowTeamsUseCase {
    execute(params: ListTeamsParams): Promise<Result<WorkflowTeamList, UseCaseError>>;
}

export const ListWorkflowTeamsUseCase = createAbstraction<IListWorkflowTeamsUseCase>(
    "Workflows/ListWorkflowTeamsUseCase"
);

export namespace ListWorkflowTeamsUseCase {
    export type Interface = IListWorkflowTeamsUseCase;
    export type Params = ListTeamsParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowTeamList, UseCaseError>>;
}
