import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { WorkflowsPermissionFlags } from "~/shared/permissions/WorkflowsPermissionFlags.js";

/*
 * The `workflows` permission (spec 8, D54): the flags of `WorkflowsPermissionFlags` on an API
 * security permission; full access is `workflows.*`.
 */
export interface IWorkflowsSecurityPermission
    extends SecurityPermission, WorkflowsPermissionFlags {}
