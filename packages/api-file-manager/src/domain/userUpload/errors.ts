import { BaseError } from "@webiny/feature/api";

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
