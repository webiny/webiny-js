import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowNotFoundError } from "~/admin/domain/workflow/errors.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { EditorWorkflow } from "~/admin/editor/domain/types.js";

export interface GetWorkflowUseCaseParams {
    // The app the workflow belongs to; the operation routes by it (R348).
    app: WorkflowAppKind;
    id: string;
}

export interface IGetWorkflowErrors {
    notFound: WorkflowNotFoundError;
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetWorkflowErrors[keyof IGetWorkflowErrors];

/*
 * One workflow by id. A workflow that is gone fails with `Workflows/Workflow/NotFound`. A failure
 * is the failed `Result`: the API's error as a `DomainError` with its code and data, recognized
 * with `error.is(code)`.
 */
export interface IGetWorkflowUseCase {
    execute(params: GetWorkflowUseCaseParams): Promise<Result<EditorWorkflow, UseCaseError>>;
}

export const GetWorkflowUseCase = createAbstraction<IGetWorkflowUseCase>(
    "Workflows/GetWorkflowUseCase"
);

export namespace GetWorkflowUseCase {
    export type Interface = IGetWorkflowUseCase;
    export type Params = GetWorkflowUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<EditorWorkflow, UseCaseError>>;
}
