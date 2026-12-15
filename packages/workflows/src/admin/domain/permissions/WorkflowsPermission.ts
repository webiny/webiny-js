import type { Identity } from "@webiny/app-admin/domain/Identity.js";
import type { IWorkflowsSecurityPermission } from "~/admin/types.js";
import { WORKFLOWS_FULL_ACCESS_PERMISSION } from "~/shared/permissions/constants.js";
import { WORKFLOWS_PERMISSION } from "~/shared/permissions/constants.js";
import { ForcePublishScope } from "~/shared/permissions/ForcePublishScope.js";
import type { WorkflowsForcePublishScopeData } from "~/shared/permissions/WorkflowsForcePublishScopeData.js";
import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";

// What the signed-in identity may do in workflows (R259), for display gates only: the server keeps every check.
export class WorkflowsPermission {
    private constructor(
        private readonly fullAccess: boolean,
        private readonly entries: IWorkflowsSecurityPermission[]
    ) {}

    /*
     * `getPermission("workflows.*")` finds the exact full-access entry or a pattern entry that
     * matches it (`*`), as the server's `isFullAccess` does. `getPermissions("workflows")` returns
     * one entry per role that has one, so several roles add up. The stored values are booleans.
     */
    public static fromIdentity(identity: Identity): WorkflowsPermission {
        const fullAccess = identity.getPermission(WORKFLOWS_FULL_ACCESS_PERMISSION) !== null;
        const entries = identity.getPermissions<IWorkflowsSecurityPermission>(WORKFLOWS_PERMISSION);
        return new WorkflowsPermission(fullAccess, entries);
    }

    public toSet(): WorkflowsPermissionSet {
        const fullAccess = this.fullAccess;
        const editor = fullAccess || this.entries.some(entry => entry.editor === true);
        const reassign = fullAccess || this.entries.some(entry => entry.reassign === true);

        return { fullAccess, editor, reassign };
    }

    /*
     * Whether the permission covers a namespace (`<app>.<target>`, for example `cms.article`). The
     * app must match whole, so `cm` never matches `cms.article`.
     */
    public allowsForcePublish(namespace: string): boolean {
        if (this.fullAccess) {
            return true;
        }
        const scopes: WorkflowsForcePublishScopeData[] = [];
        for (const entry of this.entries) {
            scopes.push(...(entry.forcePublish ?? []));
        }
        return scopes.some(scope => ForcePublishScope.from(scope).matches(namespace));
    }
}
