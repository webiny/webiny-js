import type { WorkflowsForcePublishScopeData } from "./WorkflowsForcePublishScopeData.js";

/*
 * The fields of the stored `workflows` permission (spec 8, D54):
 * `{ name: "workflows", editor?: true, reassign?: true, forcePublish?: [...] }`. A missing flag
 * means the action is not granted. Each side extends its own permission base with these.
 */
export interface WorkflowsPermissionFlags {
    editor?: boolean;
    reassign?: boolean;
    forcePublish?: WorkflowsForcePublishScopeData[];
}
