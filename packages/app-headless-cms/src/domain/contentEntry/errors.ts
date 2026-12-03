import { BaseError } from "@webiny/feature/admin";

/*
 * Content entry errors, with the same codes as api-headless-cms's entry errors. An error the API
 * returns arrives as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class EntryNotFoundError extends BaseError {
    override readonly code = "Cms/Entry/NotFound" as const;

    public constructor(id?: string) {
        super({
            message: id ? `Entry "${id}" was not found!` : `Entry was not found!`
        });
    }
}
