import { createFeature } from "@webiny/feature/admin";
import { CmsWorkflowEditorAppAdapter as AdapterAbstraction } from "./abstractions.js";
import { CmsWorkflowEditorAppAdapter } from "./CmsWorkflowEditorAppAdapter.js";

/*
 * Resolves only the app adapter: the mounting component renders in the plugin pass, where nothing
 * may resolve a use case (R349, R354).
 */
export const CmsWorkflowEditorMountingFeature = createFeature({
    name: "CmsWorkflows/EditorMounting",
    register(container) {
        container.register(CmsWorkflowEditorAppAdapter).inSingletonScope();
    },
    resolve(container) {
        return {
            app: container.resolve(AdapterAbstraction)
        };
    }
});
