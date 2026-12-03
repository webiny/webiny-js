import { BaseError } from "@webiny/feature/admin";

/*
 * Page errors, with the same codes as api-website-builder's page errors. An error the API returns
 * arrives as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class PageNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "WebsiteBuilder/Page/NotFound" as const;

    public constructor(id: string) {
        super({
            message: "Page not found!",
            data: {
                id
            }
        });
    }
}

export class PageNotAuthorizedError extends BaseError {
    override readonly code = "WebsiteBuilder/Page/NotAuthorized" as const;

    public constructor() {
        super({ message: "Not authorized!" });
    }
}

export class PageValidationError extends BaseError {
    override readonly code = "WebsiteBuilder/Page/ValidationError" as const;

    public constructor(message: string) {
        super({ message });
    }
}

export class PagePersistenceError extends BaseError {
    override readonly code = "WebsiteBuilder/Page/PersistenceError" as const;

    public constructor(message: string) {
        super({ message });
    }
}
