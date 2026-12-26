import { createFeature } from "@webiny/feature/admin";
import { ListFoldersGqlGateway } from "@webiny/app-aco/features/folders/listFolders/ListFoldersGqlGateway.js";
import { WbWorkflowEditorGateway } from "./WbWorkflowEditorGateway/WbWorkflowEditorGateway.js";

export const WbWorkflowEditorFeature = createFeature({
    name: "WebsiteBuilderWorkflows/WorkflowEditor",
    register(container) {
        container.register(ListFoldersGqlGateway);
        container.register(WbWorkflowEditorGateway).inSingletonScope();
    }
});
