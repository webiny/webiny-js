import { createAbstraction } from "@webiny/feature/api";
import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";

export interface IWorkflowsPermissions {
    isFullAccess(): Promise<boolean>;
    canEdit(): Promise<boolean>;
    canReassign(): Promise<boolean>;
    canForcePublish(namespace: string): Promise<boolean>;
    getPermissionSet(): Promise<WorkflowsPermissionSet>;
}

export const WorkflowsPermissions =
    createAbstraction<IWorkflowsPermissions>("WorkflowsPermissions");

export namespace WorkflowsPermissions {
    export type Interface = IWorkflowsPermissions;
}
