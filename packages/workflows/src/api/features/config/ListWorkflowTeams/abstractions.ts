import { createAbstraction, type Result } from "@webiny/feature/api";
import type { WorkflowTeamList } from "~/api/domain/config/types.js";
import type { WorkflowLookupError, WorkflowValidationError } from "~/api/domain/workflow/errors.js";
import type {
    WorkflowsNotAuthenticatedError,
    WorkflowsNotAuthorizedError
} from "~/api/domain/permissions/errors.js";

export interface ListWorkflowTeamsInput {
    search?: string | null;
    ids?: string[] | null;
    limit?: number | null;
}

export interface IListWorkflowTeamsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    validation: WorkflowValidationError;
    lookup: WorkflowLookupError;
}

type UseCaseError = IListWorkflowTeamsUseCaseErrors[keyof IListWorkflowTeamsUseCaseErrors];

export interface IListWorkflowTeamsUseCase {
    execute(input?: ListWorkflowTeamsInput): Promise<Result<WorkflowTeamList, UseCaseError>>;
}

export const ListWorkflowTeamsUseCase = createAbstraction<IListWorkflowTeamsUseCase>(
    "ListWorkflowTeamsUseCase"
);

export namespace ListWorkflowTeamsUseCase {
    export type Interface = IListWorkflowTeamsUseCase;
    export type Input = ListWorkflowTeamsInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowTeamList, UseCaseError>>;
}
