import { BaseError } from "@webiny/feature/admin";

/*
 * Language errors, with the same codes as the API's (`~/api/domain/errors.ts`). An error the API
 * returns arrives as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it.
 */

export class LanguagePersistenceError extends BaseError {
    override readonly code = "Languages/Language/PersistenceError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}
