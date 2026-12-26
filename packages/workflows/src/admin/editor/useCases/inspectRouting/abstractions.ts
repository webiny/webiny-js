import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowValidationError } from "~/admin/domain/workflow/errors.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { InspectRoutingParams } from "~/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";

export interface InspectRoutingUseCaseParams extends InspectRoutingParams {
    app: WorkflowAppKind;
}

export interface IInspectRoutingErrors {
    validation: WorkflowValidationError;
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IInspectRoutingErrors[keyof IInspectRoutingErrors];

export interface IInspectRoutingUseCase {
    execute(params: InspectRoutingUseCaseParams): Promise<Result<RoutingInspection, UseCaseError>>;
}

export const InspectRoutingUseCase = createAbstraction<IInspectRoutingUseCase>(
    "Workflows/InspectRoutingUseCase"
);

export namespace InspectRoutingUseCase {
    export type Interface = IInspectRoutingUseCase;
    export type Params = InspectRoutingUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<RoutingInspection, UseCaseError>>;
}
