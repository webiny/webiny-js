import { BaseError } from "@webiny/feature/admin";

/*
 * API key errors, with the same codes and data as api-core's API key errors. An error the API
 * returns arrives as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class ApiKeyNotFoundError extends BaseError {
    override readonly code = "Security/ApiKey/NotFound" as const;

    public constructor() {
        super({
            message: "API key was not found!"
        });
    }
}

export class ApiKeyNotAuthorizedError extends BaseError<{ message?: string }> {
    override readonly code = "Security/ApiKey/NotAuthorized" as const;

    public constructor(data: { message?: string } = {}) {
        super({
            message: data.message || "Not authorized!",
            data
        });
    }
}

export class ApiKeyValidationError extends BaseError<{ message: string }> {
    override readonly code = "Security/ApiKey/Validation" as const;

    public constructor(message: string) {
        super({
            message,
            data: { message }
        });
    }
}

export class ApiKeyPersistenceError extends BaseError {
    override readonly code = "Security/ApiKey/Persistence" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}
