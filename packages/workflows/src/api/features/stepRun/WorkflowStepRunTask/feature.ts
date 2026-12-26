import { createFeature } from "@webiny/feature/api";
import { WorkflowStepRunTaskDefinition } from "./WorkflowStepRunTaskDefinition.js";

export const WorkflowStepRunTaskFeature = createFeature({
    name: "Workflows/WorkflowStepRunTask",
    register(container) {
        container.register(WorkflowStepRunTaskDefinition);
    }
});
