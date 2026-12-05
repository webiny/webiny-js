import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { AutomationDefinition } from "~/editor/domain/types.js";

export interface IListAutomationDefinitionsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListAutomationDefinitionsErrors[keyof IListAutomationDefinitionsErrors];

/*
 * Lists the automation definitions an automation step can run. A failure is the failed `Result`:
 * the API's error as a `GatewayError` with its code and data.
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
