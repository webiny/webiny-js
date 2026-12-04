import { BaseError } from "@webiny/feature/admin";

/*
 * Self-hosted auth errors the login screen can get, with the same codes as the API's
 * (`src/api/domain/errors.ts`). An error the API returns arrives as a `GatewayError` with one of
 * these codes: the classes describe its type, and `error.is(code)` recognizes it. The admin raises
 * an error itself as an instance of its class.
 */

/** Deliberately generic: it never says whether the email or the password was wrong. */
export class InvalidCredentialsError extends BaseError {
    override readonly code = "SelfHostedAuth/Credentials/Invalid" as const;

    public constructor(message = "Invalid credentials.") {
        super({ message });
    }
}

/** The installation has no mail transport, so no reset code can be delivered. */
export class MailerNotConfiguredError extends BaseError {
    override readonly code = "SelfHostedAuth/PasswordReset/MailerNotConfigured" as const;

    public constructor(message: string) {
        super({ message });
    }
}

export class TooManyResetRequestsError extends BaseError {
    override readonly code = "SelfHostedAuth/PasswordReset/TooManyRequests" as const;

    public constructor() {
        super({
            message: "Too many password reset requests for this email address. Try again later."
        });
    }
}

export class InvalidResetCodeError extends BaseError {
    override readonly code = "SelfHostedAuth/PasswordReset/InvalidCode" as const;

    public constructor() {
        super({ message: "The password reset code is invalid or has expired." });
    }
}

export class WeakPasswordError extends BaseError {
    override readonly code = "SelfHostedAuth/Password/TooWeak" as const;

    public constructor(message: string) {
        super({ message });
    }
}
