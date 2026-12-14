import { Identity } from "@webiny/app-admin/domain/Identity.js";
import type { WorkflowsPermissionFlags } from "~/shared/permissions/WorkflowsPermissionFlags.js";

// The stored `workflows` permission (R259): booleans and scopes, one entry per role.
export interface IWorkflowsSecurityPermission
    extends Identity.Permission, WorkflowsPermissionFlags {}
