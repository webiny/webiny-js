import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Actor } from "~/api/domain/review/types.js";
import type { Workflow } from "~/api/domain/workflow/types.js";
import type { WorkflowHasActiveReviewsError } from "~/api/domain/workflow/errors.js";
import type { WorkflowNotFoundError } from "~/api/domain/workflow/errors.js";
import type { WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";

export interface DeleteWorkflowInput {
    id: string;
    actor: Actor;
}

export interface IDeleteWorkflowUseCaseErrors {
    notFound: WorkflowNotFoundError;
    hasActiveReviews: WorkflowHasActiveReviewsError;
    persistence: WorkflowPersistenceError;
}

type UseCaseError = IDeleteWorkflowUseCaseErrors[keyof IDeleteWorkflowUseCaseErrors];

export interface IDeleteWorkflowUseCase {
    execute(input: DeleteWorkflowInput): Promise<Result<Workflow, UseCaseError>>;
}

export const DeleteWorkflowUseCase =
    createAbstraction<IDeleteWorkflowUseCase>("DeleteWorkflowUseCase");

export namespace DeleteWorkflowUseCase {
    export type Interface = IDeleteWorkflowUseCase;
    export type Input = DeleteWorkflowInput;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Workflow, UseCaseError>>;
}
