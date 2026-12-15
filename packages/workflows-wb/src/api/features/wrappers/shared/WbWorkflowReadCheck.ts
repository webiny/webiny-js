import type { WorkflowsPermissions } from "@webiny/workflows/api/features/permissions/WorkflowsPermissions/index.js";
import type { WbPermissions } from "@webiny/api-website-builder/features/permissions/abstractions.js";

// Pages workflows are readable by those who manage workflows or can read pages. A workflow lists
// its steps and reviewers, which an identity without access to pages has no reason to see. Readers
// who are not editors get the reader view (no routing rules).
export class WbWorkflowReadCheck {
    private constructor(
        private readonly workflowsPermissions: WorkflowsPermissions.Interface,
        private readonly wbPermissions: WbPermissions.Interface
    ) {}

    static from(
        workflowsPermissions: WorkflowsPermissions.Interface,
        wbPermissions: WbPermissions.Interface
    ): WbWorkflowReadCheck {
        return new WbWorkflowReadCheck(workflowsPermissions, wbPermissions);
    }

    async canRead(): Promise<boolean> {
        if (await this.workflowsPermissions.canEdit()) {
            return true;
        }
        return this.wbPermissions.canRead("page");
    }
}
