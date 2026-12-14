import { WorkflowModelParser } from "@webiny/workflows/api/features/model/WorkflowModelParser/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

/** A `cms.<modelId>` workflow model: the `cms` app and the CMS model id (D15, D137, R113). */
class CmsWorkflowModelParserImpl implements WorkflowModelParser.Interface {
    public parse(model: string): WorkflowModelParser.Parsed | null {
        const modelId = CmsNamespace.parse(model)?.modelId ?? null;
        return modelId ? { app: "cms", modelId } : null;
    }
}

export const CmsWorkflowModelParser = WorkflowModelParser.createImplementation({
    implementation: CmsWorkflowModelParserImpl,
    dependencies: []
});
