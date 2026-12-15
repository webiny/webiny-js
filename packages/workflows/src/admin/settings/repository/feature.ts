import { createFeature } from "@webiny/feature/admin";
import { WorkflowSettingsGateway } from "~/admin/settings/gateway/WorkflowSettingsGateway.js";
import { WorkflowSettingsRepository } from "./WorkflowSettingsRepository.js";

export const WorkflowSettingsRepositoryFeature = createFeature({
    name: "Workflows/WorkflowSettingsRepository",
    register(container) {
        container.register(WorkflowSettingsGateway).inSingletonScope();
        container.register(WorkflowSettingsRepository).inSingletonScope();
    }
});
