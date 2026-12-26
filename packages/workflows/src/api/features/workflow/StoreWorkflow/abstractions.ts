import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Actor } from "~/api/domain/review/types.js";
import type { Workflow } from "~/api/domain/workflow/types.js";
import type { WorkflowValues } from "~/api/domain/workflow/types.js";
import type { WorkflowConflictError } from "~/api/domain/workflow/errors.js";
import type { WorkflowNotFoundError } from "~/api/domain/workflow/errors.js";
import type { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";
import type { WorkflowValidationError } from "~/api/domain/workflow/errors.js";

export interface StoreWorkflowInput {
    workflow: WorkflowValues;
    savedOn?: string | null;
    actor: Actor;
}

export interface IStoreWorkflowUseCaseErrors {
    validation: WorkflowValidationError;
    conflict: WorkflowConflictError;
    notFound: WorkflowNotFoundError;
    persistence: WorkflowPersistenceError;
}

type UseCaseError = IStoreWorkflowUseCaseErrors[keyof IStoreWorkflowUseCaseErrors];

export interface IStoreWorkflowUseCase {
    execute(input: StoreWorkflowInput): Promise<Result<Workflow, UseCaseError>>;
}

export const StoreWorkflowUseCase =
    createAbstraction<IStoreWorkflowUseCase>("StoreWorkflowUseCase");

export namespace StoreWorkflowUseCase {
    export type Interface = IStoreWorkflowUseCase;
    export type Input = StoreWorkflowInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Workflow, UseCaseError>>;
}
