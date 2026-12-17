import type { WorkflowsForcePublishScopeData } from "./WorkflowsForcePublishScopeData.js";

export interface WorkflowsPermissionFlags {
    editor?: boolean;
    reassign?: boolean;
    forcePublish?: WorkflowsForcePublishScopeData[];
}
