import { BaseError } from "@webiny/feature/admin";

/*
 * Mailer errors, with the same codes and data as the API's mailer errors
 * (`@webiny/api-mailer`, `src/domain/errors.ts`). An error the API returns arrives as a
 * `GatewayError` with one of these codes: the classes describe its type, and `error.is(code)`
 * recognizes it. The admin raises an error itself as an instance of its class.
 */

export interface MailerValidationIssue {
    code: string;
    message: string;
    path: (string | number)[];
}

export interface MailerSettingsValidationErrorData {
    errors: MailerValidationIssue[];
}

export class MailerSettingsValidationError extends BaseError<MailerSettingsValidationErrorData> {
    override readonly code = "Mailer/Settings/Validation" as const;

    public constructor(data: MailerSettingsValidationErrorData = { errors: [] }) {
        super({
            message: "Settings validation failed.",
            data
        });
    }
}

export class MailerSettingsNotAuthorizedError extends BaseError {
    override readonly code = "Mailer/Settings/NotAuthorized" as const;

    public constructor(message = "Not allowed to update the mailer settings.") {
        super({ message });
    }
}

export class MailerSettingsLockedByCodeError extends BaseError {
    override readonly code = "Mailer/Settings/LockedByCode" as const;

    public constructor() {
        super({
            message: "Mailer settings are managed by code and cannot be saved via the API."
        });
    }
}

export class UnknownTransportSettingsError extends BaseError<{ transport: string }> {
    override readonly code = "Mailer/Settings/UnknownTransport" as const;

    public constructor(transport: string) {
        super({
            message: `Mail transport "${transport}" has no settings.`,
            data: { transport }
        });
    }
}

export class TestMailNotAuthorizedError extends BaseError {
    override readonly code = "Mailer/SendTestMail/NotAuthorized" as const;

    public constructor() {
        super({ message: "Not allowed to send a test email." });
    }
}

export class TestMailNotConfiguredError extends BaseError {
    override readonly code = "Mailer/SendTestMail/NotConfigured" as const;

    public constructor() {
        super({
            message: "No mail transport is configured, so there is nothing to test."
        });
    }
}
