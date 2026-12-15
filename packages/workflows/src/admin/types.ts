import { Identity } from "@webiny/app-admin/domain/Identity.js";
import type { WorkflowsPermissionFlags } from "~/shared/permissions/WorkflowsPermissionFlags.js";

export interface IWorkflowsSecurityPermission
    extends Identity.Permission, WorkflowsPermissionFlags {}
