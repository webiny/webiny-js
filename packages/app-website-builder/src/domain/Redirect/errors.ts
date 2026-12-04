import { BaseError } from "@webiny/feature/admin";

/*
 * Redirect errors, with the same codes as api-website-builder's redirect errors. An error the API
 * returns arrives as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class RedirectNotFoundError extends BaseError {
    override readonly code = "WebsiteBuilder/Redirect/NotFound" as const;

    public constructor(id: string) {
        super({
            message: `Redirect with id "${id}" not found!`
        });
    }
}

export class RedirectValidationError extends BaseError {
    override readonly code = "WebsiteBuilder/Redirect/ValidationError" as const;

    public constructor(message: string) {
        super({ message });
    }
}

export class RedirectPersistenceError extends BaseError {
    override readonly code = "WebsiteBuilder/Redirect/PersistenceError" as const;

    public constructor(message: string) {
        super({ message });
    }
}

export class RedirectNotAuthorizedError extends BaseError {
    override readonly code = "WebsiteBuilder/Redirect/NotAuthorized" as const;

    public constructor() {
        super({ message: "Not authorized!" });
    }
}
