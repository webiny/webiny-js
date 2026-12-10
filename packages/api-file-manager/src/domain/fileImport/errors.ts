import { BaseError } from "@webiny/feature/api";

export class FileImportInvalidUrlError extends BaseError<{ url: string }> {
    override readonly code = "FileManager/FileImport/InvalidUrl" as const;

    constructor(url: string, reason: string) {
        super({
            message: `Can't import from "${url}": ${reason}`,
            data: { url }
        });
    }
}

export class FileImportPrivateAddressError extends BaseError<{ url: string }> {
    override readonly code = "FileManager/FileImport/PrivateAddress" as const;

    constructor(url: string) {
        super({
            message: `Can't import from "${url}": it points to a private or local network address. Only files on the public internet can be imported.`,
            data: { url }
        });
    }
}

export class FileImportTooManyRedirectsError extends BaseError<{ url: string; limit: number }> {
    override readonly code = "FileManager/FileImport/TooManyRedirects" as const;

    constructor(url: string, limit: number) {
        super({
            message: `Can't import from "${url}": it redirected more than ${limit} times.`,
            data: { url, limit }
        });
    }
}

export class FileImportTooLargeError extends BaseError<{ url: string; maxBytes: number }> {
    override readonly code = "FileManager/FileImport/TooLarge" as const;

    constructor(url: string, maxBytes: number) {
        super({
            message: `Can't import from "${url}": the file is larger than ${maxBytes} bytes, the most File Manager accepts.`,
            data: { url, maxBytes }
        });
    }
}

export class FileImportTimeoutError extends BaseError<{ url: string; timeoutMs: number }> {
    override readonly code = "FileManager/FileImport/Timeout" as const;

    constructor(url: string, timeoutMs: number) {
        super({
            message: `Can't import from "${url}": the download didn't finish in ${timeoutMs / 1000} seconds.`,
            data: { url, timeoutMs }
        });
    }
}

export class FileImportHttpStatusError extends BaseError<{ url: string; status: number }> {
    override readonly code = "FileManager/FileImport/HttpStatus" as const;

    constructor(url: string, status: number) {
        super({
            message: `Can't import from "${url}": the server answered ${status}, not 200.`,
            data: { url, status }
        });
    }
}

export class FileImportNetworkError extends BaseError<{ url: string }> {
    override readonly code = "FileManager/FileImport/NetworkError" as const;

    constructor(url: string, reason: string) {
        super({
            message: `Can't import from "${url}": ${reason}`,
            data: { url }
        });
    }
}

export class FileImportNotFoundError extends BaseError<{ id: string }> {
    override readonly code = "FileManager/FileImport/NotFound" as const;

    constructor(id: string) {
        super({
            message: `There is no file import with ID "${id}". Use the ID importFileFromUrl returned.`,
            data: { id }
        });
    }
}

export class FileImportLimitReachedError extends BaseError<{ limit: number }> {
    override readonly code = "FileManager/FileImport/LimitReached" as const;

    constructor(limit: number) {
        super({
            message: `You already have ${limit} file imports running. Wait for one to finish (check it with getFileImport), then try again.`,
            data: { limit }
        });
    }
}

export class FileImportPersistenceError extends BaseError {
    override readonly code = "FileManager/FileImport/PersistenceError" as const;

    constructor(message: string) {
        super({ message });
    }

    static from(error: unknown): FileImportPersistenceError {
        if (error instanceof Error) {
            return new FileImportPersistenceError(error.message);
        }
        if (error && typeof error === "object" && "message" in error) {
            return new FileImportPersistenceError(String(error.message));
        }
        return new FileImportPersistenceError(String(error));
    }
}

/** Every way a download can fail. */
export type FileDownloadError =
    | FileImportInvalidUrlError
    | FileImportPrivateAddressError
    | FileImportTooManyRedirectsError
    | FileImportTooLargeError
    | FileImportTimeoutError
    | FileImportHttpStatusError
    | FileImportNetworkError;
