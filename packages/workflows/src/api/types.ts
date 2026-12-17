import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import type { WorkflowsPermissionFlags } from "~/shared/permissions/WorkflowsPermissionFlags.js";

export interface IWorkflowsSecurityPermission
    extends SecurityPermission, WorkflowsPermissionFlags {}
