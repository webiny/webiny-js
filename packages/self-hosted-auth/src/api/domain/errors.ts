import { BaseError } from "@webiny/feature/api";

/**
 * Deliberately generic: we never reveal whether it was the email or the
 * password that was wrong, to avoid leaking which accounts exist.
 */
export class InvalidCredentialsError extends BaseError {
    override readonly code = "SelfHostedAuth/Credentials/Invalid" as const;

    constructor() {
        super({ message: "Invalid credentials." });
    }
}

export class CredentialNotFoundError extends BaseError<{ userId: string }> {
    override readonly code = "SelfHostedAuth/Credentials/NotFound" as const;

    constructor(userId: string) {
        super({ message: "Credential not found.", data: { userId } });
    }
}

export class NotAuthorizedError extends BaseError {
    override readonly code = "Security/Identity/NotAuthorized" as const;

    constructor() {
        super({ message: "Not authorized." });
    }
}

/**
 * The CLI reset token did not verify: bad signature, wrong issuer or audience, expired, or
 * malformed. Intentionally undifferentiated: the caller cannot act on the distinction, and
 * spelling it out would only help someone probing the endpoint.
 */
export class InvalidResetTokenError extends BaseError {
    override readonly code = "SelfHostedAuth/PasswordReset/InvalidToken" as const;

    constructor() {
        super({ message: "The password reset token is invalid or has expired." });
    }
}

/**
 * No credential exists for the given email. Unlike login, this is safe to state plainly: the
 * caller already proved possession of the signing secret, so it learns nothing it could not
 * learn anyway, and an operator resetting a password needs to know they typed the wrong address.
 */
export class CredentialNotFoundForEmailError extends BaseError<{ email: string }> {
    override readonly code = "SelfHostedAuth/Credentials/NotFoundForEmail" as const;

    constructor(email: string) {
        super({ message: `No credential found for "${email}".`, data: { email } });
    }
}

/**
 * The emailed reset code did not check out: wrong, already spent, expired, out of attempts, or
 * never issued for that address. Undifferentiated on purpose, like `InvalidResetTokenError`. The
 * user can only do one thing about any of them, which is ask for another code, and spelling out
 * which one it was would answer questions for someone working through a list of addresses.
 */
export class InvalidResetCodeError extends BaseError {
    override readonly code = "SelfHostedAuth/PasswordReset/InvalidCode" as const;

    constructor() {
        super({ message: "The password reset code is invalid or has expired." });
    }
}

/**
 * The project has no mail transport configured, so no code can be delivered to anybody. Reported
 * before the account is looked up and worded the same either way, so it says nothing about whether
 * the address exists. It names the CLI command because this is the exact situation that command was
 * built for: a locked-out administrator on an installation where mail was never set up.
 */
export class MailerNotConfiguredError extends BaseError {
    override readonly code = "SelfHostedAuth/PasswordReset/MailerNotConfigured" as const;

    constructor() {
        super({
            message:
                "This installation cannot send email, so password reset codes cannot be " +
                "delivered. An administrator can set a password directly by running " +
                "`yarn webiny reset-password <email>`, or configure a mail transport in Settings."
        });
    }
}

/**
 * The credential store could not be read or written. Its own error rather than a raw throw, for the
 * same reason as the one below: a database being down should arrive at the caller as something it
 * can report, not as an exception thrown through a resolver.
 */
export class CredentialsPersistenceError extends BaseError {
    override readonly code = "SelfHostedAuth/Credentials/PersistenceError" as const;

    constructor() {
        super({ message: "Could not reach the credential store. Try again later." });
    }
}

/**
 * The reset code store could not be read or written. Its own error rather than a raw throw, so a
 * database being down arrives at the resolver as a result the caller can report, the way every
 * other repository in the codebase reports persistence failures.
 */
export class PasswordResetPersistenceError extends BaseError {
    override readonly code = "SelfHostedAuth/PasswordReset/PersistenceError" as const;

    constructor() {
        super({ message: "The password reset could not be completed. Try again later." });
    }
}

/**
 * The task that mails the code could not be started. Happens before anything is known about the
 * account, so it can be reported: it says the installation is struggling, not who is registered.
 */
export class PasswordResetTaskError extends BaseError {
    override readonly code = "SelfHostedAuth/PasswordReset/TaskError" as const;

    constructor() {
        super({ message: "The password reset could not be completed. Try again later." });
    }
}

/**
 * The mail transport refused the reset code. Only ever raised in the task that sends it, never to
 * the person who asked: a delivery failure only happens for an address with an account.
 */
export class PasswordResetDeliveryError extends BaseError {
    override readonly code = "SelfHostedAuth/PasswordReset/DeliveryError" as const;

    constructor() {
        super({ message: "Could not deliver a password reset code." });
    }
}

/**
 * Too many codes have been requested for this address lately. Counted for every address that is
 * asked about, including addresses with no account, so that arriving at this error reveals nothing
 * beyond the fact that somebody has been typing it in.
 */
export class TooManyResetRequestsError extends BaseError {
    override readonly code = "SelfHostedAuth/PasswordReset/TooManyRequests" as const;

    constructor() {
        super({
            message: "Too many password reset requests for this email address. Try again later."
        });
    }
}

export class WeakPasswordError extends BaseError {
    override readonly code = "SelfHostedAuth/Password/TooWeak" as const;

    constructor(message: string) {
        super({ message });
    }
}

/**
 * Some user already signs in with this address. A user signs in by address alone, and admin users are
 * per tenant, so this can fire for an address the current tenant has never seen: the account belongs to
 * a user somewhere else on the installation.
 */
export class AccountExistsError extends BaseError<{ email: string }> {
    override readonly code = "SelfHostedAuth/Account/AlreadyExists" as const;

    constructor(email: string) {
        super({
            message: "An account with this email already exists.",
            data: { email }
        });
    }
}
