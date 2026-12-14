import { BaseError } from "@webiny/feature/admin";
import { SettingsErrorCode } from "~/shared/settings/errors.js";
import type { WorkflowSettingsValidationErrorData } from "~/shared/settings/errors.js";

/*
 * Workflow settings errors, with the same codes and data as the API's settings errors. An error
 * the API returns arrives as a `DomainError` with one of these codes, recognized with
 * `error.is(code)`.
 */
export class WorkflowSettingsValidationError extends BaseError<WorkflowSettingsValidationErrorData> {
    override readonly code = SettingsErrorCode.Validation;

    public constructor(message: string, data: WorkflowSettingsValidationErrorData) {
        super({ message, data });
    }
}

export class WorkflowSettingsPersistenceError extends BaseError {
    override readonly code = SettingsErrorCode.Persistence;

    public constructor() {
        super({ message: "The workflow settings could not be read or saved." });
    }
}
