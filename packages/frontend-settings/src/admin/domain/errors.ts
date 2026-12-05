import { BaseError } from "@webiny/feature/admin";

/*
 * Frontend settings errors, with the same codes and data as the API's (`~/api/domain/errors.ts`,
 * and `NotAuthorizedError` from `@webiny/api-core`). An error the API returns arrives as a
 * `GatewayError` with one of these codes: the classes describe its type, and `error.is(code)`
 * recognizes it. The admin raises an error itself as an instance of its class.
 */

export class InvalidFrontendDomainError extends BaseError {
    override readonly code = "FrontendSettings/Settings/InvalidDomain" as const;

    public constructor(domain: string) {
        super({
            message: `"${domain}" is not a valid frontend domain. Use an http:// or https:// URL.`
        });
    }
}

export class FrontendSettingsNotAuthorizedError extends BaseError<Record<string, any> | undefined> {
    override readonly code = "Security/Identity/NotAuthorized" as const;

    public constructor(message = "Not authorized!") {
        super({ message });
    }
}
