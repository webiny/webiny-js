import { BaseError } from "@webiny/feature/admin";

/*
 * Dashboard errors. The ones the API returns use the API's codes (`@webiny/api-dashboard`
 * `domain/errors.ts`): they arrive as a `GatewayError` with that code, the classes describe their
 * type, and `error.is(code)` recognizes them. The admin raises `DashboardLayoutNotFoundError`
 * itself.
 */

export class DashboardNotAuthenticatedError extends BaseError {
    override readonly code = "Security/Identity/NotAuthenticated" as const;

    public constructor() {
        super({
            message: "Only a signed-in identity has a dashboard."
        });
    }
}

export class DashboardPersistenceError extends BaseError {
    override readonly code = "Dashboard/Layout/PersistenceError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}

export class DashboardValidationError extends BaseError<{ message: string }> {
    override readonly code = "Dashboard/Layout/Validation" as const;

    public constructor(message: string) {
        super({
            message,
            data: { message }
        });
    }
}

/** The admin: the user has no stored dashboard layout, because they never customized it. */
export class DashboardLayoutNotFoundError extends BaseError {
    override readonly code = "Dashboard/Layout/NotFound" as const;

    public constructor() {
        super({
            message: "The user has no stored dashboard layout."
        });
    }
}
