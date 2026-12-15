import { GatewayError } from "@webiny/app/errors/index.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import { WorkflowEditorAppGateway } from "~/admin/editor/appGateway/abstractions.js";
import { requireEnvelopeData } from "~/admin/gateway/requireEnvelopeData.js";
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

/*
 * Registration order (R349): this singleton collects the app gateways when it is first built, so
 * nothing may resolve it, the editor repository or an editor use case while the plugins render.
 * Route elements and editor components resolve it after every app has registered its gateway.
 *
 * Each method sends the app gateway exactly the parameters it took before the routing existed,
 * built field by field without `app` (R347), and unwraps the envelope once for every app (R346).
 * Whatever fails (an error envelope, a missing answer, the app gateway's own failure or an app
 * nobody registered) is thrown as a `GatewayError`.
 */
class WorkflowEditorGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private appGateways: WorkflowEditorAppGateway.Interface[]) {}

    async listModels(params: ListWorkflowModelsUseCase.Params): Promise<WorkflowModelPageDto> {
        const { data } = await requireEnvelopeData(() => {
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
        const { data } = await requireEnvelopeData(() => {
            return this.forApp(params.app).getWorkflow(params.id);
        });
        return data;
    }

    async storeWorkflow(params: StoreWorkflowUseCase.Params): Promise<EditorWorkflowDto> {
        const { data } = await requireEnvelopeData(() => {
            return this.forApp(params.app).storeWorkflow({
                data: params.data,
                savedOn: params.savedOn
            });
        });
        return data;
    }

    async deleteWorkflow(params: DeleteWorkflowUseCase.Params): Promise<EditorWorkflowDto> {
        const { data } = await requireEnvelopeData(() => {
            return this.forApp(params.app).deleteWorkflow(params.id);
        });
        return data;
    }

    async inspectRouting(params: InspectRoutingUseCase.Params): Promise<RoutingInspectionDto> {
        const { data } = await requireEnvelopeData(() => {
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
        // `false` is a valid answer, so only a missing answer (`null`, `undefined`) is an error.
        const { data } = await requireEnvelopeData(() => {
            return this.forApp(params.app).folderExists({ id: params.id, type: params.type });
        }, isBoolean);
        return data;
    }

    async listFolders(params: ListAppFoldersUseCase.Params): Promise<AppFolder[]> {
        const { data } = await requireEnvelopeData(() => {
            return this.forApp(params.app).listFolders({ modelId: params.modelId });
        });
        return data;
    }

    // The first registered app gateway of the app wins (A114).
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
