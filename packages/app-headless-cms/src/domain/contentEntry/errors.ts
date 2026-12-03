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

export class EntryAlreadyExistsError extends BaseError {
    override readonly code = "Cms/Entry/AlreadyExists" as const;

    public constructor(id: string) {
        super({
            message: `Entry "${id}" already exists.`
        });
    }
}

/**
 * One field the API rejected. `parents` is the path to a nested field: the parent `fieldId`, the
 * item index for list fields, and the template's `gqlTypeName` for dynamic zones.
 */
export interface EntryInvalidField {
    id: string;
    fieldId: string;
    storageId: string;
    error: string;
    parents?: (string | number)[];
}

/**
 * The API rejected the entry's values. Its `data` is the list of rejected fields, as the API sends
 * it (empty when the whole entry was rejected, for example "Model does not support publishing.").
 */
export class EntryValidationError extends BaseError<EntryInvalidField[]> {
    override readonly code = "Cms/Entry/ValidationError" as const;

    public constructor(message: string, data?: EntryInvalidField[]) {
        super({
            message,
            data: data ?? []
        });
    }
}

export class EntryLockedError extends BaseError {
    override readonly code = "Cms/Entry/Locked" as const;

    public constructor() {
        super({
            message: `Cannot update entry because it's locked.`
        });
    }
}

export class EntryNotAuthorizedError extends BaseError {
    override readonly code = "Cms/Entry/NotAuthorized" as const;

    public constructor(message?: string) {
        super({
            message: message || "Not authorized!"
        });
    }
}

export class EntryPersistenceError extends BaseError {
    override readonly code = "Cms/Entry/PersistenceError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}

/**
 * The action was not carried out because the user dismissed a dialog a decorator asked them to
 * confirm first (for example the workflows warning about a review in progress). Admin-only: the
 * API never returns it. Callers stop without showing an error, as they did for the `false` these
 * use cases used to resolve with.
 */
export class EntryActionCancelledError extends BaseError {
    override readonly code = "Cms/Entry/ActionCancelled" as const;

    public constructor() {
        super({
            message: "The action was cancelled."
        });
    }
}
