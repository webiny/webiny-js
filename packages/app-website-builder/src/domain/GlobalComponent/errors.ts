import { BaseError } from "@webiny/feature/admin";

/*
 * Global component errors, with the same codes as api-website-builder's global component errors.
 * An error the API returns arrives as a `GatewayError` with one of these codes: the classes describe
 * its type, and `error.is(code)` recognizes it.
 */

export class GlobalComponentNotFoundError extends BaseError<{ name: string; language: string }> {
    override readonly code = "WebsiteBuilder/GlobalComponent/NotFound" as const;

    public constructor(name: string, language: string) {
        super({
            message: `Global component "${name}" in language "${language}" was not found!`,
            data: { name, language }
        });
    }
}

export class GlobalComponentValidationError extends BaseError {
    override readonly code = "WebsiteBuilder/GlobalComponent/ValidationError" as const;

    public constructor(message: string) {
        super({ message });
    }
}
