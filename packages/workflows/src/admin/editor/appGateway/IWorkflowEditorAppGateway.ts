import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { EditorEnvelope } from "~/admin/editor/gateway/dto.js";
import type { EditorWorkflowDto } from "~/admin/editor/gateway/dto.js";
import type { RoutingInspectionDto } from "~/admin/editor/gateway/dto.js";
import type { WorkflowModelPageDto } from "~/admin/editor/gateway/dto.js";
import type { AppFolder } from "~/admin/editor/domain/types.js";
import type { EditorWorkflowInput } from "~/admin/editor/domain/types.js";
import type { RoutingStepConfig } from "~/admin/editor/domain/types.js";

export interface ListWorkflowModelsParams {
    search: string;
    hasWorkflow: boolean | null;
    limit: number;
    after: string | null;
}

export interface StoreWorkflowParams {
    data: EditorWorkflowInput;
    savedOn: string | null;
}

export interface InspectRoutingParams {
    stepConfig: RoutingStepConfig;
    requesterId: string;
    folderId: string | null;
    modelId: string | null;
}

export interface FolderExistsParams {
    id: string;
    type: string;
}

export interface ListFoldersParams {
    modelId: string | null;
}

export interface IWorkflowEditorAppGateway {
    readonly app: WorkflowAppKind;
    listModels(params: ListWorkflowModelsParams): Promise<EditorEnvelope<WorkflowModelPageDto>>;
    getWorkflow(id: string): Promise<EditorEnvelope<EditorWorkflowDto>>;
    storeWorkflow(params: StoreWorkflowParams): Promise<EditorEnvelope<EditorWorkflowDto>>;
    deleteWorkflow(id: string): Promise<EditorEnvelope<EditorWorkflowDto>>;
    inspectRouting(params: InspectRoutingParams): Promise<EditorEnvelope<RoutingInspectionDto>>;
    folderExists(params: FolderExistsParams): Promise<EditorEnvelope<boolean>>;
    listFolders(params: ListFoldersParams): Promise<EditorEnvelope<AppFolder[]>>;
}
