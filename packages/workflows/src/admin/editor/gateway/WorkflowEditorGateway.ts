import { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import { WorkflowEditorAppGateway } from "~/admin/editor/appGateway/abstractions.js";
import { ApiEnvelope } from "~/admin/gateway/ApiEnvelope.js";
import type { DeleteWorkflowUseCase } from "~/admin/editor/useCases/deleteWorkflow/abstractions.js";
import type { FolderExistsUseCase } from "~/admin/editor/useCases/folderExists/abstractions.js";
import type { GetWorkflowUseCase } from "~/admin/editor/useCases/getWorkflow/abstractions.js";
import type { InspectRoutingUseCase } from "~/admin/editor/useCases/inspectRouting/abstractions.js";
import type { ListAppFoldersUseCase } from "~/admin/editor/useCases/listAppFolders/abstractions.js";
import type { ListWorkflowModelsUseCase } from "~/admin/editor/useCases/listWorkflowModels/abstractions.js";
import type { StoreWorkflowUseCase } from "~/admin/editor/useCases/storeWorkflow/abstractions.js";
import type { AppFolder } from "~/admin/editor/domain/types.js";
import type { EditorWorkflowDto } from "./dto.js";
import type { RoutingInspectionDto } from "./dto.js";
import type { WorkflowModelPageDto } from "./dto.js";
import { WorkflowEditorGateway as GatewayAbstraction } from "./abstractions.js";

const isBoolean = (data: boolean | null | undefined): data is boolean => {
    return typeof data === "boolean";
};

// Registration order is load-bearing: resolve this only after every app has registered its gateway.
class WorkflowEditorGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private appGateways: WorkflowEditorAppGateway.Interface[]) {}

    async listModels(params: ListWorkflowModelsUseCase.Params): Promise<WorkflowModelPageDto> {
        const { data } = await ApiEnvelope.data(() => {
            return this.forApp(params.app).listModels({
                search: params.search,
                hasWorkflow: params.hasWorkflow,
                limit: params.limit,
                after: params.after
            });
        });
        return data;
    }

    async getWorkflow(params: GetWorkflowUseCase.Params): Promise<EditorWorkflowDto> {
        const { data } = await ApiEnvelope.data(() => {
            return this.forApp(params.app).getWorkflow(params.id);
        });
        return data;
    }

    async storeWorkflow(params: StoreWorkflowUseCase.Params): Promise<EditorWorkflowDto> {
        const { data } = await ApiEnvelope.data(() => {
            return this.forApp(params.app).storeWorkflow({
                data: params.data,
                savedOn: params.savedOn
            });
        });
        return data;
    }

    async deleteWorkflow(params: DeleteWorkflowUseCase.Params): Promise<EditorWorkflowDto> {
        const { data } = await ApiEnvelope.data(() => {
            return this.forApp(params.app).deleteWorkflow(params.id);
        });
        return data;
    }

    async inspectRouting(params: InspectRoutingUseCase.Params): Promise<RoutingInspectionDto> {
        const { data } = await ApiEnvelope.data(() => {
            return this.forApp(params.app).inspectRouting({
                stepConfig: params.stepConfig,
                requesterId: params.requesterId,
                folderId: params.folderId,
                modelId: params.modelId
            });
        });
        return data;
    }

    async folderExists(params: FolderExistsUseCase.Params): Promise<boolean> {
        const { data } = await ApiEnvelope.data(() => {
            return this.forApp(params.app).folderExists({ id: params.id, type: params.type });
        }, isBoolean);
        return data;
    }

    async listFolders(params: ListAppFoldersUseCase.Params): Promise<AppFolder[]> {
        const { data } = await ApiEnvelope.data(() => {
            return this.forApp(params.app).listFolders({ modelId: params.modelId });
        });
        return data;
    }

    private forApp(app: WorkflowAppKind): WorkflowEditorAppGateway.Interface {
        const appGateway = this.appGateways.find(item => item.app === app);
        if (!appGateway) {
            throw new GatewayError({ message: `No workflows app is registered for "${app}".` });
        }
        return appGateway;
    }
}

export const WorkflowEditorGateway = GatewayAbstraction.createImplementation({
    implementation: WorkflowEditorGatewayImpl,
    dependencies: [[WorkflowEditorAppGateway, { multiple: true }]]
});
