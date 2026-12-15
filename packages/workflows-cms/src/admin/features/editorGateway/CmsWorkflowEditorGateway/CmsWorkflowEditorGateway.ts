import { ROOT_FOLDER } from "@webiny/app-aco/constants.js";
import { ListFoldersGateway } from "@webiny/app-aco/features/folders/listFolders/abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import type { AppFolder } from "@webiny/workflows/admin/editor/domain/types.js";
import { buildAppFolders } from "@webiny/workflows/admin/editor/folders/buildAppFolders.js";
import type { EditorEnvelope } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { EditorErrorDto } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { EditorListMetaDto } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { EditorWorkflowDto } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { RoutingInspectionDto } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { WorkflowModelPageDto } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { WorkflowModelRowDto } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { FolderExistsParams } from "@webiny/workflows/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { InspectRoutingParams } from "@webiny/workflows/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { ListFoldersParams } from "@webiny/workflows/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { ListWorkflowModelsParams } from "@webiny/workflows/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { StoreWorkflowParams } from "@webiny/workflows/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { WorkflowAppKind } from "@webiny/workflows/admin/domain/WorkflowAppKind.js";
import type { CmsOperationResponse } from "~/admin/features/gateway/graphql/CmsOperationResponse.js";
import { WorkflowEditorAppGateway as GatewayAbstraction } from "@webiny/workflows/admin/editor/appGateway/abstractions.js";
import { CMS_ENTRY_FOLDER_EXISTS } from "../graphql/cmsEntryFolderExists.js";
import { DELETE_CMS_ENTRY_WORKFLOW } from "../graphql/deleteCmsEntryWorkflow.js";
import { GET_CMS_ENTRY_WORKFLOW } from "../graphql/getCmsEntryWorkflow.js";
import { INSPECT_CMS_ENTRY_ROUTING } from "../graphql/inspectCmsEntryRouting.js";
import { LIST_CMS_ENTRY_WORKFLOW_MODELS } from "../graphql/listCmsEntryWorkflowModels.js";
import { STORE_CMS_ENTRY_WORKFLOW } from "../graphql/storeCmsEntryWorkflow.js";

// A list answer of the server: the rows and the page meta next to the error.
interface CmsWorkflowModelListEnvelope {
    data: WorkflowModelRowDto[] | null;
    meta: EditorListMetaDto | null;
    error: EditorErrorDto | null;
}

class CmsWorkflowEditorGatewayImpl implements GatewayAbstraction.Interface {
    // The routing `WorkflowEditorGateway` picks this gateway for `app: "cms"` (R347).
    public readonly app: WorkflowAppKind = "cms";

    constructor(
        private client: MainGraphQLClient.Interface,
        private listFoldersGateway: ListFoldersGateway.Interface
    ) {}

    async listModels(
        params: ListWorkflowModelsParams
    ): Promise<EditorEnvelope<WorkflowModelPageDto>> {
        const search = params.search.length > 0 ? params.search : null;

        const response = await this.client.execute<
            CmsOperationResponse<"listCmsEntryWorkflowModels", CmsWorkflowModelListEnvelope>
        >({
            query: LIST_CMS_ENTRY_WORKFLOW_MODELS,
            variables: {
                search,
                hasWorkflow: params.hasWorkflow,
                limit: params.limit,
                after: params.after
            }
        });

        const envelope = response.cms.listCmsEntryWorkflowModels;
        if (envelope.error) {
            return { data: null, error: envelope.error };
        }
        if (!envelope.data) {
            return { data: null, error: null };
        }
        const meta: EditorListMetaDto = envelope.meta ?? { cursor: null, hasMoreItems: false };
        return { data: { rows: envelope.data, meta }, error: null };
    }

    async getWorkflow(id: string): Promise<EditorEnvelope<EditorWorkflowDto>> {
        const response = await this.client.execute<
            CmsOperationResponse<"getCmsEntryWorkflow", EditorEnvelope<EditorWorkflowDto>>
        >({
            query: GET_CMS_ENTRY_WORKFLOW,
            variables: { id }
        });

        return response.cms.getCmsEntryWorkflow;
    }

    async storeWorkflow(params: StoreWorkflowParams): Promise<EditorEnvelope<EditorWorkflowDto>> {
        const response = await this.client.execute<
            CmsOperationResponse<"storeCmsEntryWorkflow", EditorEnvelope<EditorWorkflowDto>>
        >({
            query: STORE_CMS_ENTRY_WORKFLOW,
            variables: { data: params.data, savedOn: params.savedOn }
        });

        return response.cms.storeCmsEntryWorkflow;
    }

    async deleteWorkflow(id: string): Promise<EditorEnvelope<EditorWorkflowDto>> {
        const response = await this.client.execute<
            CmsOperationResponse<"deleteCmsEntryWorkflow", EditorEnvelope<EditorWorkflowDto>>
        >({
            query: DELETE_CMS_ENTRY_WORKFLOW,
            variables: { id }
        });

        return response.cms.deleteCmsEntryWorkflow;
    }

    async inspectRouting(
        params: InspectRoutingParams
    ): Promise<EditorEnvelope<RoutingInspectionDto>> {
        const response = await this.client.execute<
            CmsOperationResponse<"inspectCmsEntryRouting", EditorEnvelope<RoutingInspectionDto>>
        >({
            query: INSPECT_CMS_ENTRY_ROUTING,
            variables: {
                stepConfig: params.stepConfig,
                modelId: params.modelId,
                requesterId: params.requesterId,
                folderId: params.folderId
            }
        });

        return response.cms.inspectCmsEntryRouting;
    }

    async folderExists(params: FolderExistsParams): Promise<EditorEnvelope<boolean>> {
        const response = await this.client.execute<
            CmsOperationResponse<"cmsEntryFolderExists", EditorEnvelope<boolean>>
        >({
            query: CMS_ENTRY_FOLDER_EXISTS,
            variables: { id: params.id, type: params.type }
        });

        return response.cms.cmsEntryFolderExists;
    }

    // The ACO folders of type `cms:<modelId>` the admin can see (R292); without a model there is no type to ask for.
    async listFolders(params: ListFoldersParams): Promise<EditorEnvelope<AppFolder[]>> {
        if (params.modelId === null) {
            return { data: [], error: null };
        }

        const folders = await this.listFoldersGateway.execute(`cms:${params.modelId}`);

        return { data: buildAppFolders(folders, ROOT_FOLDER), error: null };
    }
}

/*
 * The CMS registration of the shared `WorkflowEditorAppGateway` token (R347). It keeps its app name
 * (R344): the CMS and WB registrations of one token stay distinguishable.
 */
export const CmsWorkflowEditorGateway = GatewayAbstraction.createImplementation({
    implementation: CmsWorkflowEditorGatewayImpl,
    dependencies: [MainGraphQLClient, ListFoldersGateway]
});
