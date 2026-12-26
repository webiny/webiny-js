export const PermissionsErrorCode = {
    NotAuthorized: "Workflows/Workflow/NotAuthorized"
} as const;

export interface WorkflowsNotAuthorizedErrorData {
    action: string;
}
