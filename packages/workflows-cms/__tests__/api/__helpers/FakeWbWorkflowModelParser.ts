import { WorkflowModelParser } from "@webiny/workflows/api/features/model/WorkflowModelParser/index.js";

class FakeWbWorkflowModelParserImpl implements WorkflowModelParser.Interface {
    public parse(model: string): WorkflowModelParser.Parsed | null {
        return model === "wb.page" ? { app: "wb", modelId: "wbyWbPage" } : null;
    }
}

export const FakeWbWorkflowModelParser = WorkflowModelParser.createImplementation({
    implementation: FakeWbWorkflowModelParserImpl,
    dependencies: []
});
