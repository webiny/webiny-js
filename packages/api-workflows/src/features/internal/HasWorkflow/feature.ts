import { createFeature } from "@webiny/feature/api";
import { HasWorkflowUseCase } from "./HasWorkflowUseCase.js";

export const HasWorkflowFeature = createFeature({
    name: "workflows.internal.hasWorkflow",
    register(container) {
        container.register(HasWorkflowUseCase);
    }
});
