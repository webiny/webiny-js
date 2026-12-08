import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { Workflow } from "@webiny/api-workflows/domain/workflow/types.js";
import type { WorkflowsNotAuthenticatedError } from "@webiny/api-workflows/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/api-workflows/domain/workflow/errors.js";

export interface IListCmsEntryWorkflowsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    persistence: WorkflowPersistenceError;
}

type UseCaseError = IListCmsEntryWorkflowsUseCaseErrors[keyof IListCmsEntryWorkflowsUseCaseErrors];

export interface IListCmsEntryWorkflowsUseCase {
    execute(): Promise<Result<Workflow[], UseCaseError>>;
}

/**
 * The Headless CMS workflows the identity can read: all for workflow editors, otherwise those bound
 * to a model whose entries it can read. The API takes no paging input: v1
 * binds one model per workflow, so the list is at most the model count (R59, A23); the
 * implementation reads every page of the engine's list.
 */
export const ListCmsEntryWorkflowsUseCase = createAbstraction<IListCmsEntryWorkflowsUseCase>(
    "ListCmsEntryWorkflowsUseCase"
);

export namespace ListCmsEntryWorkflowsUseCase {
    export type Interface = IListCmsEntryWorkflowsUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Workflow[], UseCaseError>>;
}
