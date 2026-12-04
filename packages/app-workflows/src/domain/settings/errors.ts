import { BaseError } from "@webiny/feature/admin";

/*
 * Workflow settings errors, with the same codes and data as api-workflows' settings errors. An
 * error the API returns arrives as a `GatewayError` with one of these codes, recognized with
 * `error.is(code)`.
 */

export interface WorkflowSettingsValidationErrorData {
    userId: string;
    app?: string;
}

export class WorkflowSettingsValidationError extends BaseError<WorkflowSettingsValidationErrorData> {
    override readonly code = "Workflows/Settings/Validation" as const;

    public constructor(message: string, data: WorkflowSettingsValidationErrorData) {
        super({ message, data });
    }
}

export class WorkflowSettingsPersistenceError extends BaseError {
    override readonly code = "Workflows/Settings/Persistence" as const;

    public constructor() {
        super({ message: "The workflow settings could not be read or saved." });
    }
}
