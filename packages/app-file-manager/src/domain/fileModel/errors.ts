import { BaseError } from "@webiny/feature/admin";

/*
 * Raised by the admin when the API answers the file model query with no model and no error. The API
 * has no error of its own for this, because it always has a file model.
 */
export class FileModelNotFoundError extends BaseError {
    override readonly code = "FileManager/FileModel/NotFound" as const;

    public constructor() {
        super({
            message: "Could not fetch file model."
        });
    }
}
