import { BaseError } from "@webiny/feature/api";
import { TEMPORARY_UPLOAD_DAYS } from "./UserUploadFolder.js";

export class UserUploadNotAuthenticatedError extends BaseError {
    override readonly code = "Security/Identity/NotAuthenticated" as const;

    constructor() {
        super({
            message: "Sign in to upload a file."
        });
    }
}

export class UserUploadValidationError extends BaseError<{ purpose: string }> {
    override readonly code = "FileManager/UserUpload/ValidationError" as const;

    constructor(message: string, purpose: string) {
        super({
            message,
            data: { purpose }
        });
    }
}

/**
 * The key is not a file the caller uploaded, or nothing is stored under it any more. The two are
 * one error, so a caller can't learn whether another user's key exists.
 */
export class UserUploadNotFoundError extends BaseError<{ key: string }> {
    override readonly code = "FileManager/UserUpload/NotFound" as const;

    constructor(key: string) {
        super({
            message: `There is no uploaded file "${key}". A temporary upload is deleted after ${TEMPORARY_UPLOAD_DAYS} days.`,
            data: { key }
        });
    }
}
