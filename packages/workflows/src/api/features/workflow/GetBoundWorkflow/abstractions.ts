import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Workflow } from "~/api/domain/workflow/types.js";
import type { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";

export interface GetBoundWorkflowInput {
    model: string;
}

export interface IGetBoundWorkflowUseCaseErrors {
    persistence: WorkflowPersistenceError;
}

type UseCaseError = IGetBoundWorkflowUseCaseErrors[keyof IGetBoundWorkflowUseCaseErrors];

export interface IGetBoundWorkflowUseCase {
    execute(input: GetBoundWorkflowInput): Promise<Result<Workflow | null, UseCaseError>>;
}

export const GetBoundWorkflowUseCase =
    createAbstraction<IGetBoundWorkflowUseCase>("GetBoundWorkflowUseCase");

export namespace GetBoundWorkflowUseCase {
    export type Interface = IGetBoundWorkflowUseCase;
    export type Input = GetBoundWorkflowInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Workflow | null, UseCaseError>>;
}
