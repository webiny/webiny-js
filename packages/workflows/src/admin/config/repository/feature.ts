import { createFeature } from "@webiny/feature/admin";
import { WorkflowConfigGateway } from "~/admin/config/gateway/WorkflowConfigGateway.js";
import { WorkflowConfigRepository } from "./WorkflowConfigRepository.js";

export const WorkflowConfigRepositoryFeature = createFeature({
    name: "Workflows/WorkflowConfigRepository",
    register(container) {
        container.register(WorkflowConfigGateway).inSingletonScope();
        container.register(WorkflowConfigRepository).inSingletonScope();
    }
});
