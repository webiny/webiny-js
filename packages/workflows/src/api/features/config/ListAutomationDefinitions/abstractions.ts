import { createAbstraction, type Result } from "@webiny/feature/api";
import type { AutomationDefinitionInfo } from "~/api/domain/config/types.js";
import type { WorkflowLookupError } from "~/api/domain/workflow/errors.js";
import type { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";
import type {
    WorkflowsNotAuthenticatedError,
    WorkflowsNotAuthorizedError
} from "~/api/domain/permissions/errors.js";

export interface IListAutomationDefinitionsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    persistence: WorkflowPersistenceError;
    lookup: WorkflowLookupError;
}

type UseCaseError =
    IListAutomationDefinitionsUseCaseErrors[keyof IListAutomationDefinitionsUseCaseErrors];

export interface IListAutomationDefinitionsUseCase {
    execute(): Promise<Result<AutomationDefinitionInfo[], UseCaseError>>;
}

export const ListAutomationDefinitionsUseCase =
    createAbstraction<IListAutomationDefinitionsUseCase>("ListAutomationDefinitionsUseCase");

export namespace ListAutomationDefinitionsUseCase {
    export type Interface = IListAutomationDefinitionsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<AutomationDefinitionInfo[], UseCaseError>>;
}
