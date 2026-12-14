import type { Identity } from "@webiny/app-admin/domain/Identity.js";
import type { IWorkflowsSecurityPermission } from "~/admin/types.js";
import { WORKFLOWS_FULL_ACCESS_PERMISSION } from "~/shared/permissions/constants.js";
import { WORKFLOWS_PERMISSION } from "~/shared/permissions/constants.js";
import { ForcePublishScope } from "~/shared/permissions/ForcePublishScope.js";
import type { WorkflowsForcePublishScopeData } from "~/shared/permissions/WorkflowsForcePublishScopeData.js";

// What the identity's `workflows` permissions let it force publish, for display gates only.
export class ForcePublishPermission {
    private constructor(
        private readonly fullAccess: boolean,
        private readonly scopes: WorkflowsForcePublishScopeData[]
    ) {}

    /*
     * `getPermission("workflows.*")` finds the exact full-access entry or a pattern entry that
     * matches it (`*`). `getPermissions("workflows")` returns one entry per role, so several roles
     * add up.
     */
    public static fromIdentity(identity: Identity): ForcePublishPermission {
        const fullAccess = identity.getPermission(WORKFLOWS_FULL_ACCESS_PERMISSION) !== null;
        const entries = identity.getPermissions<IWorkflowsSecurityPermission>(WORKFLOWS_PERMISSION);
        const scopes: WorkflowsForcePublishScopeData[] = [];
        for (const entry of entries) {
            scopes.push(...(entry.forcePublish ?? []));
        }
        return new ForcePublishPermission(fullAccess, scopes);
    }

    /*
     * Whether the permission covers a namespace (`<app>.<target>`, for example `cms.article`). The
     * app must match whole, so `cm` never matches `cms.article`.
     */
    public allows(namespace: string): boolean {
        if (this.fullAccess) {
            return true;
        }
        return this.scopes.some(scope => ForcePublishScope.from(scope).matches(namespace));
    }
}
