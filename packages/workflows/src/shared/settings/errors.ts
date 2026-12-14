export const SettingsErrorCode = {
    Validation: "Workflows/Settings/Validation",
    Persistence: "Workflows/Settings/Persistence"
} as const;

export interface WorkflowSettingsValidationErrorData {
    userId: string;
    app?: string;
}
