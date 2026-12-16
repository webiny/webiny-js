import { createFeature } from "@webiny/feature/api";
import { WorkflowModelParserService } from "./WorkflowModelParserService/WorkflowModelParserService.js";

export const WorkflowModelFeature = createFeature({
    name: "Workflows/WorkflowModel",
    register(container) {
        container.register(WorkflowModelParserService);
    }
});
