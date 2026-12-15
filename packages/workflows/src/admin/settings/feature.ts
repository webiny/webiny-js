import { createFeature } from "@webiny/feature/admin";
import { WorkflowSettingsRepositoryFeature } from "./repository/feature.js";
import { GetWorkflowSettingsFeature } from "./useCases/getWorkflowSettings/feature.js";
import { UpdateWorkflowSettingsFeature } from "./useCases/updateWorkflowSettings/feature.js";

export const WorkflowSettingsServicesFeature = createFeature({
    name: "Workflows/WorkflowSettingsServices",
    register(container) {
        WorkflowSettingsRepositoryFeature.register(container);
        GetWorkflowSettingsFeature.register(container);
        UpdateWorkflowSettingsFeature.register(container);
    }
});
