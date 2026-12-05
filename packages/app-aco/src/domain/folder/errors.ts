import { BaseError } from "@webiny/feature/admin";

/*
 * Folder errors, with the same codes as api-aco's folder errors. An error the API returns arrives
 * as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class FolderNotFoundError extends BaseError<{ folder: { id: string } }> {
    override readonly code = "Aco/Folder/NotFound" as const;

    public constructor(id: string) {
        super({
            message: "Folder not found!",
            data: {
                folder: {
                    id
                }
            }
        });
    }
}

export class FolderNotAuthorizedError extends BaseError {
    override readonly code = "Aco/Folder/NotAuthorizedError" as const;

    public constructor() {
        super({
            message: "Not authorized."
        });
    }
}

export class FolderValidationError extends BaseError {
    override readonly code = "Aco/Folder/ValidationError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}

export class FolderNotEmptyError extends BaseError {
    override readonly code = "Aco/Folder/NotEmpty" as const;

    public constructor() {
        super({
            message: "Folder is not empty."
        });
    }
}

export class FolderCannotMoveToNewParentError extends BaseError {
    override readonly code = "Aco/Folder/CannotMoveToNewParent" as const;

    public constructor() {
        super({
            message:
                "Cannot move folder to a new parent because you don't have access to the new parent."
        });
    }
}

export class FolderPersistenceError extends BaseError {
    override readonly code = "Aco/Folder/PersistenceError" as const;

    public constructor(message: string) {
        super({
            message
        });
    }
}
