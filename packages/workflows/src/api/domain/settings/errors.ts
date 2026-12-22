import { BaseError } from "@webiny/feature/api";
import { PersistenceError } from "~/api/domain/PersistenceError.js";
import { SettingsErrorCode } from "~/shared/settings/errors.js";
import type { WorkflowSettingsValidationErrorData } from "~/shared/settings/errors.js";

export class WorkflowSettingsValidationError extends BaseError<WorkflowSettingsValidationErrorData> {
    override readonly code = SettingsErrorCode.Validation;

    constructor(message: string, data: WorkflowSettingsValidationErrorData) {
        super({ message, data });
    }
}

export class WorkflowSettingsPersistenceError extends PersistenceError {
    override readonly code = SettingsErrorCode.Persistence;

    constructor(error: unknown) {
        super("The workflow settings could not be read or saved.", error);
    }
}
