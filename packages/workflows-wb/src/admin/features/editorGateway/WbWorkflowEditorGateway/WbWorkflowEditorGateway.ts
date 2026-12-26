import { ROOT_FOLDER } from "@webiny/app-aco/constants.js";
import { ListFoldersGateway } from "@webiny/app-aco/features/folders/listFolders/abstractions.js";
import { WB_PAGE_APP as WB_PAGE_FOLDER_TYPE } from "@webiny/app-website-builder/constants.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import type { AppFolder } from "@webiny/workflows/admin/editor/domain/types.js";
import { AppFolders } from "@webiny/workflows/admin/editor/folders/AppFolders.js";
import type { EditorEnvelope } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { EditorErrorDto } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { EditorWorkflowDto } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { RoutingInspectionDto } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { WorkflowModelPageDto } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { WorkflowModelRowDto } from "@webiny/workflows/admin/editor/gateway/dto.js";
import type { FolderExistsParams } from "@webiny/workflows/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { InspectRoutingParams } from "@webiny/workflows/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { ListFoldersParams } from "@webiny/workflows/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { StoreWorkflowParams } from "@webiny/workflows/admin/editor/appGateway/IWorkflowEditorAppGateway.js";
import type { WorkflowAppKind } from "@webiny/workflows/admin/domain/WorkflowAppKind.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import type { WbOperationResponse } from "~/admin/features/gateway/graphql/WbOperationResponse.js";
import { WorkflowEditorAppGateway as GatewayAbstraction } from "@webiny/workflows/admin/editor/appGateway/abstractions.js";
import { DELETE_WEBSITE_BUILDER_PAGE_WORKFLOW } from "../graphql/deleteWebsiteBuilderPageWorkflow.js";
import { GET_WEBSITE_BUILDER_PAGE_WORKFLOW } from "../graphql/getWebsiteBuilderPageWorkflow.js";
import { INSPECT_WEBSITE_BUILDER_PAGE_ROUTING } from "../graphql/inspectWebsiteBuilderPageRouting.js";
import { LIST_WEBSITE_BUILDER_PAGE_WORKFLOW_NAMES } from "../graphql/listWebsiteBuilderPageWorkflowNames.js";
import { STORE_WEBSITE_BUILDER_PAGE_WORKFLOW } from "../graphql/storeWebsiteBuilderPageWorkflow.js";
import { WEBSITE_BUILDER_PAGE_FOLDER_EXISTS } from "../graphql/websiteBuilderPageFolderExists.js";

const WB_PAGES_MODEL_ID = "page";
const WB_PAGES_MODEL_NAME = "Pages";

interface WbPageWorkflowStepIdDto {
    id: string;
}

interface WbPageWorkflowNameDto {
    id: string;
    name: string;
    models: string[];
    steps: WbPageWorkflowStepIdDto[];
}

interface WbPageWorkflowNameListEnvelope {
    data: WbPageWorkflowNameDto[] | null;
    error: EditorErrorDto | null;
}

class WbWorkflowEditorGatewayImpl implements GatewayAbstraction.Interface {
    public readonly app: WorkflowAppKind = "wb";

    constructor(
        private client: MainGraphQLClient.Interface,
        private listFoldersGateway: ListFoldersGateway.Interface
    ) {}

    async listModels(): Promise<EditorEnvelope<WorkflowModelPageDto>> {
        const response = await this.client.execute<
            WbOperationResponse<"listWebsiteBuilderPageWorkflows", WbPageWorkflowNameListEnvelope>
        >({
            query: LIST_WEBSITE_BUILDER_PAGE_WORKFLOW_NAMES
        });

        const envelope = response.websiteBuilder.listWebsiteBuilderPageWorkflows;
        if (envelope.error) {
            return { data: null, error: envelope.error };
        }
        if (!envelope.data) {
            return { data: null, error: null };
        }
        const bound = envelope.data.find(workflow => workflow.models.includes(WB_PAGE_NAMESPACE));
        const row: WorkflowModelRowDto = {
            model: WB_PAGE_NAMESPACE,
            modelId: WB_PAGES_MODEL_ID,
            name: WB_PAGES_MODEL_NAME,
            workflow: null
        };
        if (bound) {
            row.workflow = { id: bound.id, name: bound.name, stepCount: bound.steps.length };
        }
        return {
            data: { rows: [row], meta: { cursor: null, hasMoreItems: false } },
            error: null
        };
    }

    async getWorkflow(id: string): Promise<EditorEnvelope<EditorWorkflowDto>> {
        const response = await this.client.execute<
            WbOperationResponse<"getWebsiteBuilderPageWorkflow", EditorEnvelope<EditorWorkflowDto>>
        >({
            query: GET_WEBSITE_BUILDER_PAGE_WORKFLOW,
            variables: { id }
        });

        return response.websiteBuilder.getWebsiteBuilderPageWorkflow;
    }

    async storeWorkflow(params: StoreWorkflowParams): Promise<EditorEnvelope<EditorWorkflowDto>> {
        const response = await this.client.execute<
            WbOperationResponse<
                "storeWebsiteBuilderPageWorkflow",
                EditorEnvelope<EditorWorkflowDto>
            >
        >({
            query: STORE_WEBSITE_BUILDER_PAGE_WORKFLOW,
            variables: { data: params.data, savedOn: params.savedOn }
        });

        return response.websiteBuilder.storeWebsiteBuilderPageWorkflow;
    }

    async deleteWorkflow(id: string): Promise<EditorEnvelope<EditorWorkflowDto>> {
        const response = await this.client.execute<
            WbOperationResponse<
                "deleteWebsiteBuilderPageWorkflow",
                EditorEnvelope<EditorWorkflowDto>
            >
        >({
            query: DELETE_WEBSITE_BUILDER_PAGE_WORKFLOW,
            variables: { id }
        });

        return response.websiteBuilder.deleteWebsiteBuilderPageWorkflow;
    }

    async inspectRouting(
        params: InspectRoutingParams
    ): Promise<EditorEnvelope<RoutingInspectionDto>> {
        const response = await this.client.execute<
            WbOperationResponse<
                "inspectWebsiteBuilderPageRouting",
                EditorEnvelope<RoutingInspectionDto>
            >
        >({
            query: INSPECT_WEBSITE_BUILDER_PAGE_ROUTING,
            variables: {
                stepConfig: params.stepConfig,
                requesterId: params.requesterId,
                folderId: params.folderId
            }
        });

        return response.websiteBuilder.inspectWebsiteBuilderPageRouting;
    }

    async folderExists(params: FolderExistsParams): Promise<EditorEnvelope<boolean>> {
        const response = await this.client.execute<
            WbOperationResponse<"websiteBuilderPageFolderExists", EditorEnvelope<boolean>>
        >({
            query: WEBSITE_BUILDER_PAGE_FOLDER_EXISTS,
            variables: { id: params.id }
        });

        return response.websiteBuilder.websiteBuilderPageFolderExists;
    }

    async listFolders(_params: ListFoldersParams): Promise<EditorEnvelope<AppFolder[]>> {
        const folders = await this.listFoldersGateway.execute(WB_PAGE_FOLDER_TYPE);

        return { data: AppFolders.build(folders, ROOT_FOLDER), error: null };
    }
}

export const WbWorkflowEditorGateway = GatewayAbstraction.createImplementation({
    implementation: WbWorkflowEditorGatewayImpl,
    dependencies: [MainGraphQLClient, ListFoldersGateway]
});
