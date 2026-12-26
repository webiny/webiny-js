import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ReviewWorkflowNotFoundError } from "~/admin/domain/review/errors.js";
import type { ReviewWorkflow } from "~/admin/review/domain/types.js";

export interface GetBoundWorkflowUseCaseParams {
    namespace: string;
}

export interface IGetBoundWorkflowErrors {
    workflowNotFound: ReviewWorkflowNotFoundError;
    domain: DomainError;
}

type UseCaseError = IGetBoundWorkflowErrors[keyof IGetBoundWorkflowErrors];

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
