import type { WorkflowsAccessLevel } from "./WorkflowsAccessLevel.js";
import type { WorkflowsForcePublishScopeData } from "~/shared/permissions/WorkflowsForcePublishScopeData.js";

/*
 * What the role form's Workflows group shows (R333). `editor` and `reassign` are the Custom boxes
 * ("Manage workflows", "Reassign and operate"); Full and No access carry neither. `locked` is true
 * for a `*` or other pattern entry the server matches against `workflows.*`, which the group shows
 * as Full and never changes. `forcePublish` is the Custom "Force publish" box: `null` when unticked,
 * otherwise one scope per app.
 */
export interface WorkflowsAccess {
    level: WorkflowsAccessLevel;
    editor: boolean;
    reassign: boolean;
    forcePublish: WorkflowsForcePublishScopeData[] | null;
    locked: boolean;
}
