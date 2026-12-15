import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { WorkflowsNotAuthorizedError } from "~/admin/domain/permissions/errors.js";
import type { AppFolder } from "~/admin/editor/domain/types.js";
import type { EditorWorkflow } from "~/admin/editor/domain/types.js";
import type { RoutingInspection } from "~/admin/editor/domain/types.js";
import type { WorkflowModelPage } from "~/admin/editor/domain/types.js";
import type { DeleteWorkflowUseCase } from "~/admin/editor/useCases/deleteWorkflow/abstractions.js";
import type { FolderExistsUseCase } from "~/admin/editor/useCases/folderExists/abstractions.js";
import type { GetWorkflowUseCase } from "~/admin/editor/useCases/getWorkflow/abstractions.js";
import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import type { ListAppFoldersUseCase } from "~/admin/editor/useCases/listAppFolders/abstractions.js";
import type { ListWorkflowModelsUseCase } from "~/admin/editor/useCases/listWorkflowModels/abstractions.js";
import type { StoreWorkflowUseCase } from "~/admin/editor/useCases/storeWorkflow/abstractions.js";

export interface IWorkflowEditorRepositoryErrors {
    notAuthorized: WorkflowsNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IWorkflowEditorRepositoryErrors[keyof IWorkflowEditorRepositoryErrors];

type RepositoryReturn<T> = Promise<Result<T, RepositoryError>>;

/*
 * The editor's area repository (R343): it calls `WorkflowEditorGateway` and maps the DTOs to the
 * editor's domain types. No cache. A failure of the gateway is the failed `Result`, the gateway's error wrapped in a
 * `DomainError`: the API's code (a workflow error's, such as
 * `Workflows/Workflow/Validation`) and data are kept.
 */
export interface IWorkflowEditorRepository {
    listModels(params: ListWorkflowModelsUseCase.Params): RepositoryReturn<WorkflowModelPage>;
    getWorkflow(params: GetWorkflowUseCase.Params): RepositoryReturn<EditorWorkflow>;
    storeWorkflow(params: StoreWorkflowUseCase.Params): RepositoryReturn<EditorWorkflow>;
    deleteWorkflow(params: DeleteWorkflowUseCase.Params): RepositoryReturn<EditorWorkflow>;
    inspectRouting(params: InspectRoutingUseCase.Params): RepositoryReturn<RoutingInspection>;
    folderExists(params: FolderExistsUseCase.Params): RepositoryReturn<boolean>;
    listFolders(params: ListAppFoldersUseCase.Params): RepositoryReturn<AppFolder[]>;
}

export const WorkflowEditorRepository = createAbstraction<IWorkflowEditorRepository>(
    "Workflows/WorkflowEditorRepository"
);

export namespace WorkflowEditorRepository {
    export type Interface = IWorkflowEditorRepository;
    export type Error = RepositoryError;
    export type Return<T> = RepositoryReturn<T>;
}
