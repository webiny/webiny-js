import { createFeature } from "@webiny/feature/api";
import { ReadTargetTool } from "./ReadTargetTool/ReadTargetTool.js";
import { UpdateTargetFieldsTool } from "./UpdateTargetFieldsTool/UpdateTargetFieldsTool.js";

export const BuiltInAiToolsFeature = createFeature({
    name: "Workflows/BuiltInAiTools",
    register(container) {
        container.register(ReadTargetTool);
        container.register(UpdateTargetFieldsTool);
    }
});
