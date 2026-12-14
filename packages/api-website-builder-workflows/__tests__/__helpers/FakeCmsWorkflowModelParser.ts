import { WorkflowModelParser } from "@webiny/workflows/api/features/model/WorkflowModelParser/index.js";

// A stand-in for the Headless CMS app's parser, so WB tests can bind `cms.article`.
class FakeCmsWorkflowModelParserImpl implements WorkflowModelParser.Interface {
    public parse(model: string): WorkflowModelParser.Parsed | null {
        return model === "cms.article" ? { app: "cms", modelId: "article" } : null;
    }
}

export const FakeCmsWorkflowModelParser = WorkflowModelParser.createImplementation({
    implementation: FakeCmsWorkflowModelParserImpl,
    dependencies: []
});
