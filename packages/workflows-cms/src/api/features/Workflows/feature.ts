import { createFeature } from "@webiny/feature/api";
import { WorkflowModelsBindingCheck } from "./WorkflowModelsBindingCheck/WorkflowModelsBindingCheck.js";
import { DisallowUnpublishableModelsOnBeforeCreate } from "./handlers/DisallowUnpublishableModelsOnBeforeCreate.js";
import { DisallowUnpublishableModelsOnBeforeUpdate } from "./handlers/DisallowUnpublishableModelsOnBeforeUpdate.js";

export const WorkflowsFeature = createFeature({
    name: "CmsWorkflows",
    register(container) {
        container.register(WorkflowModelsBindingCheck);
        container.register(DisallowUnpublishableModelsOnBeforeCreate);
        container.register(DisallowUnpublishableModelsOnBeforeUpdate);
    }
});
