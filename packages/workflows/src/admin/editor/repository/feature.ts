import { createFeature } from "@webiny/feature/admin";
import { WorkflowEditorGateway } from "~/admin/editor/gateway/WorkflowEditorGateway.js";
import { WorkflowEditorRepository } from "./WorkflowEditorRepository.js";

export const WorkflowEditorRepositoryFeature = createFeature({
    name: "Workflows/WorkflowEditorRepository",
    register(container) {
        container.register(WorkflowEditorGateway).inSingletonScope();
        container.register(WorkflowEditorRepository).inSingletonScope();
    }
});
