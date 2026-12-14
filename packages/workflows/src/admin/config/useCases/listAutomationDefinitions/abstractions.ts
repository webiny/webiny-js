import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";

export interface IListAutomationDefinitionsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListAutomationDefinitionsErrors[keyof IListAutomationDefinitionsErrors];

/*
 * Lists the automation definitions an automation step can run. A failure is the failed `Result`:
 * the API's error as a `DomainError` with its code and data.
 */
export interface IListAutomationDefinitionsUseCase {
    execute(): Promise<Result<AutomationDefinition[], UseCaseError>>;
}

export const ListAutomationDefinitionsUseCase =
    createAbstraction<IListAutomationDefinitionsUseCase>(
        "Workflows/ListAutomationDefinitionsUseCase"
    );

export namespace ListAutomationDefinitionsUseCase {
    export type Interface = IListAutomationDefinitionsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<AutomationDefinition[], UseCaseError>>;
}
