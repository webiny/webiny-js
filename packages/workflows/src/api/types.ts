import type { SecurityPermission } from "@webiny/api-core/types/security.js";

/** The apps and targets a `forcePublish` permission covers. */
export interface WorkflowsForcePublishScopeData {
    /** The app, for example `cms` or `wb`. */
    app: string;
    /** Target ids of the app (model ids, `page`), or `["*"]` for every target of the app. */
    targets: string[];
}

/**
 * The `workflows` permission (spec 8, D54):
 * `{ name: "workflows", editor?: true, reassign?: true, forcePublish?: [...] }`;
 * full access is `workflows.*`. A missing flag means the action is not granted.
 */
export interface IWorkflowsSecurityPermission extends SecurityPermission {
    editor?: boolean;
    reassign?: boolean;
    forcePublish?: WorkflowsForcePublishScopeData[];
}
