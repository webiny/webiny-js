import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { ListWorkflowModelsParams } from "~/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { WorkflowModelPage } from "~/admin/editor/domain/types.js";

export interface ListWorkflowModelsUseCaseParams extends ListWorkflowModelsParams {
    // The app whose models the editor lists; the operation routes by it (R348).
    app: WorkflowAppKind;
}

export interface IListWorkflowModelsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListWorkflowModelsErrors[keyof IListWorkflowModelsErrors];

/*
 * One page of the app's models with the workflow bound to each. A failure is the failed `Result`:
 * the API's error as a `DomainError` with its code and data, recognized with `error.is(code)`.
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
