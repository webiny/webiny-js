import { BaseError } from "@webiny/feature/admin";

/*
 * File errors, with the same codes and data as api-file-manager's file errors. An error the API
 * returns arrives as a `GatewayError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class FileNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "FileManager/File/NotFoundError" as const;

    public constructor(id: string) {
        super({
            message: `File with ID "${id}" not found.`,
            data: { id }
        });
    }
}

export class FileNotAuthorizedError extends BaseError {
    override readonly code = "FileManager/File/NotAuthorizedError" as const;

    public constructor() {
        super({
            message: "Not authorized."
        });
    }
}

export class FileAlreadyExistsError extends BaseError<{ key: string; id?: string }> {
    override readonly code = "FileManager/File/AlreadyExistsError" as const;

    public constructor(data: { key: string; id?: string }) {
        super({
            message: data.id
                ? `File with id "${data.id}" already exists.`
                : `File with key "${data.key}" already exists.`,
            data
        });
    }
}
