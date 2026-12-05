import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowsNotAuthorizedError } from "~/domain/permissions/errors.js";
import type { WorkflowAppKind } from "~/domain/WorkflowAppKind.js";
import type { ListWorkflowModelsParams } from "~/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { WorkflowModelPage } from "~/editor/domain/types.js";

export interface ListWorkflowModelsUseCaseParams extends ListWorkflowModelsParams {
    // The app whose models the editor lists; the operation routes by it (R348).
    app: WorkflowAppKind;
}

export interface IListWorkflowModelsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    gateway: GatewayError;
}

type UseCaseError = IListWorkflowModelsErrors[keyof IListWorkflowModelsErrors];

/*
 * One page of the app's models with the workflow bound to each. A failure is the failed `Result`:
 * the API's error as a `GatewayError` with its code and data, recognized with `error.is(code)`.
 */
export interface IListWorkflowModelsUseCase {
    execute(
        params: ListWorkflowModelsUseCaseParams
    ): Promise<Result<WorkflowModelPage, UseCaseError>>;
}

export const ListWorkflowModelsUseCase = createAbstraction<IListWorkflowModelsUseCase>(
    "Workflows/ListWorkflowModelsUseCase"
);

export namespace ListWorkflowModelsUseCase {
    export type Interface = IListWorkflowModelsUseCase;
    export type Params = ListWorkflowModelsUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<WorkflowModelPage, UseCaseError>>;
}
