import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowTeamList } from "~/admin/editor/domain/types.js";
import type { ListTeamsParams } from "~/admin/config/gateway/IWorkflowConfigGateway.js";

export interface IListWorkflowTeamsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListWorkflowTeamsErrors[keyof IListWorkflowTeamsErrors];

/*
 * Looks teams up by search or by ids; ids the server does not know come back in `missingIds`. A
 * failure is the failed `Result`: the API's error as a `DomainError` with its code and data.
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
