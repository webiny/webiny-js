import { BaseError } from "@webiny/feature/admin";

/*
 * File Manager settings errors, with the same codes and data as api-file-manager's settings errors.
 * An error the API returns arrives as a `GatewayError` with one of these codes: the classes describe
 * its type, and `error.is(code)` recognizes it. The admin raises an error itself as an instance of
 * its class.
 */

export class SettingsNotFoundError extends BaseError {
    override readonly code = "FileManager/Settings/NotFoundError" as const;

    public constructor() {
        super({
            message: "File manager settings not found."
        });
    }
}

export class SettingsNotAuthorizedError extends BaseError {
    override readonly code = "FileManager/Settings/NotAuthorizedError" as const;

    public constructor() {
        super({
            message: "Not authorized."
        });
    }
}

export interface SettingsInvalidField {
    code: string;
    message: string;
    data: Record<string, any> | null;
}

export class SettingsValidationError extends BaseError<{
    invalidFields: Record<string, SettingsInvalidField>;
}> {
    override readonly code = "FileManager/Settings/ValidationError" as const;

    public constructor(invalidFields: Record<string, SettingsInvalidField>) {
        super({
            message: "Validation failed.",
            data: { invalidFields }
        });
    }
}
