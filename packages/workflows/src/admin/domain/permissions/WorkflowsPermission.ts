import type { Identity } from "@webiny/app-admin/domain/Identity.js";
import type { IWorkflowsSecurityPermission } from "~/admin/types.js";
import { WORKFLOWS_FULL_ACCESS_PERMISSION } from "~/shared/permissions/constants.js";
import { WORKFLOWS_PERMISSION } from "~/shared/permissions/constants.js";
import { ForcePublishScope } from "~/shared/permissions/ForcePublishScope.js";
import type { WorkflowsForcePublishScopeData } from "~/shared/permissions/WorkflowsForcePublishScopeData.js";
import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";

export class WorkflowsPermission {
    private constructor(
        private readonly fullAccess: boolean,
        private readonly entries: IWorkflowsSecurityPermission[]
    ) {}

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
