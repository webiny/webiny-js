import type { SystemWorkflowValue } from "./types.js";

export class CachedSystemWorkflow {
    private constructor() {}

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
