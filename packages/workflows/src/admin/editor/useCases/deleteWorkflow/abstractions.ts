import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { WorkflowNotFoundError } from "~/admin/domain/workflow/errors.js";
import type { WorkflowHasActiveReviewsError } from "~/admin/domain/workflow/errors.js";
import type { WorkflowPersistenceError } from "~/admin/domain/workflow/errors.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { EditorWorkflow } from "~/admin/editor/domain/types.js";

export interface DeleteWorkflowUseCaseParams {
    app: WorkflowAppKind;
    id: string;
}

export interface IDeleteWorkflowErrors {
    notFound: WorkflowNotFoundError;
    hasActiveReviews: WorkflowHasActiveReviewsError;
    persistence: WorkflowPersistenceError;
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IDeleteWorkflowErrors[keyof IDeleteWorkflowErrors];

export interface IDeleteWorkflowUseCase {
    execute(params: DeleteWorkflowUseCaseParams): Promise<Result<EditorWorkflow, UseCaseError>>;
}

export const DeleteWorkflowUseCase = createAbstraction<IDeleteWorkflowUseCase>(
    "Workflows/DeleteWorkflowUseCase"
);

export namespace DeleteWorkflowUseCase {
    export type Interface = IDeleteWorkflowUseCase;
    export type Params = DeleteWorkflowUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<EditorWorkflow, UseCaseError>>;
}
