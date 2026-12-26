import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { ListWorkflowModelsParams } from "~/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { WorkflowModelPage } from "~/admin/editor/domain/types.js";

export interface ListWorkflowModelsUseCaseParams extends ListWorkflowModelsParams {
    app: WorkflowAppKind;
}

export interface IListWorkflowModelsErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListWorkflowModelsErrors[keyof IListWorkflowModelsErrors];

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
