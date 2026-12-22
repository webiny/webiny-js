import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import type { IWorkflowsSecurityPermission } from "~/api/types.js";
import { WorkflowsPermissions as Abstraction } from "./abstractions.js";
import { WORKFLOWS_FULL_ACCESS_PERMISSION } from "~/shared/permissions/constants.js";
import { WORKFLOWS_PERMISSION } from "~/shared/permissions/constants.js";
import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";
import { ForcePublishScope } from "~/shared/permissions/ForcePublishScope.js";

class WorkflowsPermissionsImpl implements Abstraction.Interface {
    public constructor(private identityContext: IdentityContext.Interface) {}

    public async isFullAccess(): Promise<boolean> {
        const permission = await this.identityContext.getPermission(
            WORKFLOWS_FULL_ACCESS_PERMISSION
        );
        return permission !== null;
    }

    public async canEdit(): Promise<boolean> {
        if (await this.isFullAccess()) {
            return true;
        }
        const permissions =
            await this.identityContext.getPermissions<IWorkflowsSecurityPermission>(
                WORKFLOWS_PERMISSION
            );
        return permissions.some(permission => permission.editor === true);
    }

    public async canReassign(): Promise<boolean> {
        if (await this.isFullAccess()) {
            return true;
        }
        const permissions =
            await this.identityContext.getPermissions<IWorkflowsSecurityPermission>(
                WORKFLOWS_PERMISSION
            );
        return permissions.some(permission => permission.reassign === true);
    }

    public async canForcePublish(namespace: string): Promise<boolean> {
        if (await this.isFullAccess()) {
            return true;
        }
        const permissions =
            await this.identityContext.getPermissions<IWorkflowsSecurityPermission>(
                WORKFLOWS_PERMISSION
            );
        return permissions.some(permission => {
            const scopes = permission.forcePublish ?? [];
            return scopes.some(scope => ForcePublishScope.from(scope).matches(namespace));
        });
    }

    public async getPermissionSet(): Promise<WorkflowsPermissionSet> {
        const [fullAccess, editor, reassign] = await Promise.all([
            this.isFullAccess(),
            this.canEdit(),
            this.canReassign()
        ]);
        return { fullAccess, editor, reassign };
    }
}

export const WorkflowsPermissions = Abstraction.createImplementation({
    implementation: WorkflowsPermissionsImpl,
    dependencies: [IdentityContext]
});
