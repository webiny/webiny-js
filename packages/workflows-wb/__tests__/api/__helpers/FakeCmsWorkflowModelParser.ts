import { WorkflowModelParser } from "@webiny/workflows/api/features/model/WorkflowModelParser/index.js";

class FakeCmsWorkflowModelParserImpl implements WorkflowModelParser.Interface {
    public parse(model: string): WorkflowModelParser.Parsed | null {
        return model === "cms.article" ? { app: "cms", modelId: "article" } : null;
    }
}

export const FakeCmsWorkflowModelParser = WorkflowModelParser.createImplementation({
    implementation: FakeCmsWorkflowModelParserImpl,
    dependencies: []
});
