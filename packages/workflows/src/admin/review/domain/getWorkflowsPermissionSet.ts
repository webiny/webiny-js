import type { Identity } from "@webiny/app-admin/domain/Identity.js";
import type { IWorkflowsSecurityPermission } from "~/admin/types.js";
import { WORKFLOWS_FULL_ACCESS_PERMISSION } from "~/shared/permissions/constants.js";
import { WORKFLOWS_PERMISSION } from "~/shared/permissions/constants.js";
import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";

/*
 * What the signed-in identity may do in workflows (R259), for display gates only: the server keeps
 * every check. `getPermission("workflows.*")` finds the exact full-access entry or a pattern entry
 * that matches it (`*`), as the server's `isFullAccess` does. `getPermissions("workflows")` returns
 * one entry per role that has one, so several roles add up. The stored values are booleans. Pure.
 */
export const getWorkflowsPermissionSet = (identity: Identity): WorkflowsPermissionSet => {
    const fullAccess = identity.getPermission(WORKFLOWS_FULL_ACCESS_PERMISSION) !== null;
    const entries = identity.getPermissions<IWorkflowsSecurityPermission>(WORKFLOWS_PERMISSION);

    const editor = fullAccess || entries.some(entry => entry.editor === true);
    const reassign = fullAccess || entries.some(entry => entry.reassign === true);

    return { fullAccess, editor, reassign };
};
