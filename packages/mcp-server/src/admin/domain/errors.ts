import { BaseError } from "@webiny/feature/admin";
import { FILE_UPLOAD_REQUEST_NOT_FOUND } from "~/shared/errors.js";

/*
 * Admin's side of the errors the API returns (`src/api/domain/errors.ts`), with the codes from
 * `src/shared/errors.ts`. An API error arrives as a `DomainError` with the same code.
 */

export class FileUploadRequestNotFoundError extends BaseError<{ id: string }> {
    override readonly code = FILE_UPLOAD_REQUEST_NOT_FOUND;

    constructor(id: string) {
        super({
            message:
                "This upload link isn't for you, or it no longer exists. Ask the app for a new one.",
            data: { id }
        });
    }
}
