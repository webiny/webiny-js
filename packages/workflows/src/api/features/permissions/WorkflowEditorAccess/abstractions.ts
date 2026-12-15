import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { WorkflowLookupError } from "~/api/domain/workflow/errors.js";
import type { WorkflowsNotAuthenticatedError } from "~/api/domain/permissions/errors.js";
import type { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";

export interface IWorkflowEditorAccessErrors {
    notAuthenticated: WorkflowsNotAuthenticatedError;
    notAuthorized: WorkflowsNotAuthorizedError;
    lookup: WorkflowLookupError;
}

type WorkflowEditorAccessError = IWorkflowEditorAccessErrors[keyof IWorkflowEditorAccessErrors];

export interface IWorkflowEditorAccess {
    check(action: string): Promise<Result<void, WorkflowEditorAccessError>>;
}

export const WorkflowEditorAccess =
    createAbstraction<IWorkflowEditorAccess>("WorkflowEditorAccess");

export namespace WorkflowEditorAccess {
    export type Interface = IWorkflowEditorAccess;
    export type Error = WorkflowEditorAccessError;
    export type Return = Promise<Result<void, WorkflowEditorAccessError>>;
}
