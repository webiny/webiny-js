import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { ReviewWorkflowNotFoundError } from "~/domain/review/errors.js";
import type { ReviewWorkflow } from "~/review/domain/types.js";

export interface GetBoundWorkflowUseCaseParams {
    namespace: string;
}

export interface IGetBoundWorkflowErrors {
    workflowNotFound: ReviewWorkflowNotFoundError;
    gateway: GatewayError;
}

type UseCaseError = IGetBoundWorkflowErrors[keyof IGetBoundWorkflowErrors];

/*
 * The workflow that binds the namespace, failing with `Workflows/Review/WorkflowNotFound` when none
 * does. The workflow list is read once per app and cached by `ReviewRepository` until a store or a
 * delete clears it (R350). A failure is the failed `Result`: the API's error as a `GatewayError`
 * with its code and data, recognized with `error.is(code)`.
 */
export interface IGetBoundWorkflowUseCase {
    execute(params: GetBoundWorkflowUseCaseParams): Promise<Result<ReviewWorkflow, UseCaseError>>;
}

export const GetBoundWorkflowUseCase = createAbstraction<IGetBoundWorkflowUseCase>(
    "Workflows/GetBoundWorkflowUseCase"
);

export namespace GetBoundWorkflowUseCase {
    export type Interface = IGetBoundWorkflowUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ReviewWorkflow, UseCaseError>>;
    export type Params = GetBoundWorkflowUseCaseParams;
}
