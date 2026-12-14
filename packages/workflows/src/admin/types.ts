import { Identity } from "@webiny/app-admin/domain/Identity.js";

// One app's part of the `forcePublish` permission: the targets it covers, or `["*"]` for all.
export interface WorkflowsForcePublishScopeData {
    app: string;
    targets: string[];
}

// The stored `workflows` permission (R259): booleans and scopes, one entry per role.
export interface IWorkflowsSecurityPermission extends Identity.Permission {
    editor?: boolean;
    reassign?: boolean;
    forcePublish?: WorkflowsForcePublishScopeData[];
}
