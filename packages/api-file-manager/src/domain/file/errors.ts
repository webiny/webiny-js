import { BaseError } from "@webiny/feature/api";

export class FilePersistenceError extends BaseError {
    override readonly code = "FileManager/File/PersistenceError" as const;

    constructor(error: Error) {
        super({
            message: error.message
        });
    }

    // From whatever a storage call threw.
    static fromUnknown(error: unknown): FilePersistenceError {
        if (error instanceof Error) {
            return new FilePersistenceError(error);
        }
        const message = String(error);
        const wrapped = new Error(message);
        return new FilePersistenceError(wrapped);
    }
}

export class FileNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "FileManager/File/NotFoundError" as const;

    constructor(id: string) {
        super({
            message: `File with ID "${id}" not found.`,
            data: { id }
        });
    }
}

export class FileNotAuthorizedError extends BaseError {
    override readonly code = "FileManager/File/NotAuthorizedError" as const;

    constructor() {
        super({
            message: `Not authorized.`
        });
    }
}

export class FileListError extends BaseError {
    override readonly code = "FileManager/File/ListError" as const;

    constructor(error: Error) {
        super({
            message: `Error listing files: ${error.message}`
        });
    }
}

export class FileCreateError extends BaseError {
    override readonly code = "FileManager/File/CreateError" as const;

    constructor(error: Error) {
        super({
            message: `Error creating file: ${error.message}`
        });
    }
}

export class FileUpdateError extends BaseError {
    override readonly code = "FileManager/File/UpdateError" as const;

    constructor(error: Error) {
        super({
            message: `Error updating file: ${error.message}`
        });
    }
}

export class FileDeleteError extends BaseError {
    override readonly code = "FileManager/File/DeleteError" as const;

    constructor(error: Error) {
        super({
            message: `Error deleting file: ${error.message}`
        });
    }
}

export class FileAlreadyExistsError extends BaseError<{ key: string; id?: string }> {
    override readonly code = "FileManager/File/AlreadyExistsError" as const;

    constructor(data: { key: string; id?: string }) {
        super({
            message: data.id
                ? `File with id "${data.id}" already exists.`
                : `File with key "${data.key}" already exists.`,
            data
        });
    }
}

export class InvalidFileSizeError extends BaseError<{
    size: number;
    minSize: number;
    maxSize: number;
}> {
    override readonly code = "FileManager/File/InvalidFileSizeError" as const;

    constructor(data: { size: number; minSize: number; maxSize: number }) {
        super({
            message: `File size ${data.size} bytes is outside allowed range (${data.minSize}-${data.maxSize} bytes).`,
            data
        });
    }
}

export class InvalidFileTypeError extends BaseError<{ type: string }> {
    override readonly code = "FileManager/File/InvalidFileTypeError" as const;

    constructor(data: { type: string }) {
        super({
            message: `File type "${data.type}" is not allowed.`,
            data
        });
    }
}

export class InvalidFileKeyError extends BaseError<{ key: string; id?: string }> {
    override readonly code = "FileManager/File/InvalidFileKeyError" as const;

    constructor(data: { key: string; id?: string }) {
        super({
            message: `File key "${data.key}" is not a valid storage key.`,
            data
        });
    }
}

export class InlineFileTooLargeError extends BaseError<{ maxSize: number }> {
    override readonly code = "FileManager/File/InlineTooLargeError" as const;

    constructor(data: { maxSize: number }) {
        super({
            message: `An inline file can be at most ${data.maxSize} bytes. Import a larger file from a URL instead.`,
            data
        });
    }
}

export class InvalidInlineFileError extends BaseError {
    override readonly code = "FileManager/File/InvalidInlineContentsError" as const;

    constructor() {
        super({
            message: "The file's contents are not valid base64."
        });
    }
}

export class PendingUploadNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "FileManager/PendingUpload/NotFoundError" as const;

    constructor(id: string) {
        super({
            message: `There is no open upload with id "${id}". It may have expired, been completed already, or been started by someone else.`,
            data: { id }
        });
    }
}

export class PendingUploadLimitError extends BaseError<{ limit: number }> {
    override readonly code = "FileManager/PendingUpload/LimitError" as const;

    constructor(data: { limit: number }) {
        super({
            message: `You already have ${data.limit} open uploads. Complete them with completeFileUpload, or wait for them to expire, before starting another.`,
            data
        });
    }
}

export class PendingUploadNotUploadedError extends BaseError<{ id: string }> {
    override readonly code = "FileManager/PendingUpload/NotUploadedError" as const;

    constructor(id: string) {
        super({
            message: `Nothing has been uploaded for upload "${id}" yet. Send the file with the upload's URL and fields first, then call completeFileUpload again.`,
            data: { id }
        });
    }
}

export class PendingUploadMismatchError extends BaseError<{
    id: string;
    expected: { size: number; type: string };
    actual: { size: number; type: string | null };
}> {
    override readonly code = "FileManager/PendingUpload/MismatchError" as const;

    constructor(data: {
        id: string;
        expected: { size: number; type: string };
        actual: { size: number; type: string | null };
    }) {
        super({
            message: `The uploaded file doesn't match what upload "${data.id}" declared (${data.expected.size} bytes of ${data.expected.type}; received ${data.actual.size} bytes of ${data.actual.type ?? "an unknown type"}). It was deleted: start a new upload with the file's exact size and type.`,
            data
        });
    }
}
