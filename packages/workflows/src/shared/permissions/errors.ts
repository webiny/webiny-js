export const PermissionsErrorCode = {
    NotAuthorized: "Workflows/Workflow/NotAuthorized"
} as const;

export interface WorkflowsNotAuthorizedErrorData {
    // What was refused, e.g. `cancel`.
    action: string;
}
