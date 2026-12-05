import { BaseError } from "@webiny/feature/admin";

/*
 * Security errors. The ones the API returns use api-core's codes: they arrive as a `GatewayError`
 * with that code, the classes describe their type, and `error.is(code)` recognizes them. The admin
 * raises the others itself, as instances of their class.
 */

/** The API: the identity has no user record (profile) on the current tenant. */
export class IdentityNotAuthorizedError extends BaseError {
    override readonly code = "Security/Identity/NotAuthorized" as const;

    public constructor(message?: string) {
        super({
            message: message || "Not authorized!"
        });
    }
}

/** The API: the request carries no valid identity. */
export class IdentityNotAuthenticatedError extends BaseError {
    override readonly code = "Security/Identity/NotAuthenticated" as const;

    public constructor(message?: string) {
        super({
            message: message || "Not authenticated!"
        });
    }
}

/** The admin: the user can't log into the current tenant, and no other tenant could be picked. */
export class TenantSelectionFailedError extends BaseError {
    override readonly code = "Security/Identity/TenantSelectionFailed" as const;

    public constructor() {
        super({
            message: "Unable to find a tenant to log into."
        });
    }
}

/** The admin: the identity logged in, but has no permissions on the current tenant. */
export class NoPermissionsError extends BaseError {
    override readonly code = "Security/Identity/NoPermissions" as const;

    public constructor() {
        super({
            message: "You have no permissions on this tenant!"
        });
    }
}
