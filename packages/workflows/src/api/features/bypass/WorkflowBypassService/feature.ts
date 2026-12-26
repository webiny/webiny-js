import { createFeature } from "@webiny/feature/api";
import { WorkflowBypassService } from "./WorkflowBypassService.js";

export const WorkflowBypassServiceFeature = createFeature({
    name: "Workflows/WorkflowBypassService",
    register(container) {
        container.register(WorkflowBypassService).inSingletonScope();
    }
});
