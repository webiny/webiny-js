import { WorkflowModelParser } from "~/api/features/model/WorkflowModelParser/index.js";

export const TEST_WB_PAGE_MODEL_ID = "testWbPage";

class TestWorkflowModelParserImpl implements WorkflowModelParser.Interface {
    public parse(model: string): WorkflowModelParser.Parsed | null {
        const cms = model.match(/^cms\.([a-zA-Z0-9_-]+)$/);
        if (cms) {
            return { app: "cms", modelId: cms[1] };
        }
        return model === "wb.page" ? { app: "wb", modelId: TEST_WB_PAGE_MODEL_ID } : null;
    }
}

export const TestWorkflowModelParser = WorkflowModelParser.createImplementation({
    implementation: TestWorkflowModelParserImpl,
    dependencies: []
});
