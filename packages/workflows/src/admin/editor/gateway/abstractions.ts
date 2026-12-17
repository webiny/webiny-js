import { createAbstraction } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { AppFolder } from "~/admin/editor/domain/types.js";
import type { EditorWorkflowDto } from "./dto.js";
import type { RoutingInspectionDto } from "./dto.js";
import type { WorkflowModelPageDto } from "./dto.js";
import type { DeleteWorkflowUseCase } from "~/admin/editor/useCases/deleteWorkflow/abstractions.js";
import type { FolderExistsUseCase } from "~/admin/editor/useCases/folderExists/abstractions.js";
import type { GetWorkflowUseCase } from "~/admin/editor/useCases/getWorkflow/abstractions.js";
import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import type { ListAppFoldersUseCase } from "~/admin/editor/useCases/listAppFolders/abstractions.js";
import type { ListWorkflowModelsUseCase } from "~/admin/editor/useCases/listWorkflowModels/abstractions.js";
import type { StoreWorkflowUseCase } from "~/admin/editor/useCases/storeWorkflow/abstractions.js";

export interface IWorkflowEditorGateway {
    listModels(params: ListWorkflowModelsUseCase.Params): Promise<WorkflowModelPageDto>;
    getWorkflow(params: GetWorkflowUseCase.Params): Promise<EditorWorkflowDto>;
    storeWorkflow(params: StoreWorkflowUseCase.Params): Promise<EditorWorkflowDto>;
    deleteWorkflow(params: DeleteWorkflowUseCase.Params): Promise<EditorWorkflowDto>;
    inspectRouting(params: InspectRoutingUseCase.Params): Promise<RoutingInspectionDto>;
    folderExists(params: FolderExistsUseCase.Params): Promise<boolean>;
    listFolders(params: ListAppFoldersUseCase.Params): Promise<AppFolder[]>;
}

export const WorkflowEditorGateway = createAbstraction<IWorkflowEditorGateway>(
    "Workflows/WorkflowEditorGateway"
);

export namespace WorkflowEditorGateway {
    export type Interface = IWorkflowEditorGateway;
    export type Error = GatewayError;
}
