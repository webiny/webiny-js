import type { Identity } from "@webiny/app-admin/domain/Identity.js";
import type { IWorkflowsSecurityPermission } from "~/admin/types.js";
import type { WorkflowsForcePublishScopeData } from "~/admin/types.js";

// What the identity's `workflows` permissions let it force publish, for display gates only.
export class ForcePublishPermission {
    private static readonly PERMISSION_NAME = "workflows";
    private static readonly FULL_ACCESS_NAME = "workflows.*";
    // Matches every target of a scope's app.
    private static readonly ALL_TARGETS = "*";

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
        const fullAccess = identity.getPermission(ForcePublishPermission.FULL_ACCESS_NAME) !== null;
        const entries = identity.getPermissions<IWorkflowsSecurityPermission>(
            ForcePublishPermission.PERMISSION_NAME
        );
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
        for (const scope of this.scopes) {
            const prefix = `${scope.app}.`;
            if (!namespace.startsWith(prefix)) {
                continue;
            }
            const target = namespace.slice(prefix.length);
            const { targets } = scope;
            if (targets.includes(ForcePublishPermission.ALL_TARGETS) || targets.includes(target)) {
                return true;
            }
        }
        return false;
    }
}
