import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowsNotAuthenticatedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "@webiny/workflows/api/domain/permissions/errors.js";
import type { WorkflowPersistenceError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { WorkflowValidationError } from "@webiny/workflows/api/domain/workflow/errors.js";
import type { ListCmsEntryWorkflowsUseCase } from "../ListCmsEntryWorkflows/index.js";

export interface ListCmsEntryWorkflowModelsInput {
    search?: string | null;
    hasWorkflow?: boolean | null;
    limit?: number | null;
    after?: string | null;
}

export interface CmsEntryWorkflowModelWorkflow {
    id: string;
    name: string;
    stepCount: number;
}

export interface CmsEntryWorkflowModel {
    model: string;
    modelId: string;
    name: string;
    workflow: CmsEntryWorkflowModelWorkflow | null;
}

export interface CmsEntryWorkflowModelListMeta {
    cursor: string | null;
    hasMoreItems: boolean;
}

export interface ListCmsEntryWorkflowModelsResult {
    items: CmsEntryWorkflowModel[];
    meta: CmsEntryWorkflowModelListMeta;
}

export interface IListCmsEntryWorkflowModelsUseCaseErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    validation: WorkflowValidationError;
    persistence: WorkflowPersistenceError;
    workflows: ListCmsEntryWorkflowsUseCase.Error;
}

type UseCaseError =
    IListCmsEntryWorkflowModelsUseCaseErrors[keyof IListCmsEntryWorkflowModelsUseCaseErrors];

export interface IListCmsEntryWorkflowModelsUseCase {
    execute(
        input: ListCmsEntryWorkflowModelsInput
    ): Promise<Result<ListCmsEntryWorkflowModelsResult, UseCaseError>>;
}

export const ListCmsEntryWorkflowModelsUseCase =
    createAbstraction<IListCmsEntryWorkflowModelsUseCase>("ListCmsEntryWorkflowModelsUseCase");

export namespace ListCmsEntryWorkflowModelsUseCase {
    export type Interface = IListCmsEntryWorkflowModelsUseCase;
    export type Input = ListCmsEntryWorkflowModelsInput;
    export type Row = CmsEntryWorkflowModel;
    export type Value = ListCmsEntryWorkflowModelsResult;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ListCmsEntryWorkflowModelsResult, UseCaseError>>;
}
