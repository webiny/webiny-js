import type { SystemWorkflowValue } from "./types.js";

// A `system.workflow` value as an app's cache holds it.
export class CachedSystemWorkflow {
    private constructor() {}

    // `null` equals only `null`; `undefined` (not selected in the cache) never equals.
    static equals(
        a: SystemWorkflowValue | null | undefined,
        b: SystemWorkflowValue | null
    ): boolean {
        if (a === undefined) {
            return false;
        }
        if (a === null || b === null) {
            return a === b;
        }
        return (
            a.workflowId === b.workflowId &&
            a.reviewState === b.reviewState &&
            a.stepId === b.stepId &&
            a.stepName === b.stepName &&
            a.stepState === b.stepState
        );
    }
}
