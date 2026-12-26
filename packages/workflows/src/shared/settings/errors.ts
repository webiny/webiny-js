export const SettingsErrorCode = {
    Validation: "Workflows/Settings/ValidationError",
    Persistence: "Workflows/Settings/PersistenceError"
} as const;

export interface WorkflowSettingsValidationErrorData {
    userId: string;
    app?: string;
}
