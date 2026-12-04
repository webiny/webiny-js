import { BaseError } from "@webiny/feature/admin";

/*
 * Admin user errors, with the same codes as api-core's user errors (and the identity provider's,
 * for an account that exists in another tenant). An error the API returns arrives as a
 * `GatewayError` with one of these codes: the classes describe its type, and `error.is(code)`
 * recognizes it. The admin raises an error itself as an instance of its class.
 */

export class UserNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "Security/AdminUser/NotFound" as const;

    public constructor(id: string) {
        super({
            message: `User "${id}" was not found!`,
            data: { id }
        });
    }
}

export class UserEmailTakenError extends BaseError<{ email: string }> {
    override readonly code = "Security/AdminUser/EmailTaken" as const;

    public constructor(email: string) {
        super({
            message: `User with email "${email}" already exists.`,
            data: { email }
        });
    }
}

export class UserValidationError extends BaseError<{ message: string }> {
    override readonly code = "Security/AdminUser/Validation" as const;

    public constructor(message: string) {
        super({
            message,
            data: { message }
        });
    }
}

export class UserNotAuthorizedError extends BaseError {
    override readonly code = "Security/AdminUser/NotAuthorized" as const;

    public constructor(message?: string) {
        super({
            message: message || "Not authorized!"
        });
    }
}

export class UserPersistenceError extends BaseError {
    override readonly code = "Security/AdminUser/Persistence" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}

export class CannotDeleteOwnAccountError extends BaseError {
    override readonly code = "Security/AdminUser/CannotDeleteOwnAccount" as const;

    public constructor() {
        super({
            message: "You can't delete your own user account."
        });
    }
}

/**
 * Creating a user whose email already has an account in another tenant: that account has to be
 * linked to this tenant instead. Sent by an identity provider that shares accounts across tenants
 * (Cognito).
 */
export class UserAccountInOtherTenantError extends BaseError<{ email: string }> {
    override readonly code = "Cognito/Account/ExistsInOtherTenant" as const;

    public constructor(email: string) {
        super({
            message: "This email already has an account in another tenant. Link it instead.",
            data: { email }
        });
    }
}
