import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { FileData } from "~/features/upload/types.js";

export interface IUserUploadDeliveryMetadata {
    /** Lets asset delivery find the file by URL. Written when the upload payload is issued. */
    write(file: FileData): Promise<Result<void, FilePersistenceError>>;
    /** Stops asset delivery from finding the file. Call it when the file is deleted. */
    delete(fileId: string): Promise<Result<void, FilePersistenceError>>;
}

/**
 * The delivery metadata of a user's permanent upload. Asset delivery, on S3 and on standalone,
 * finds a file by URL only through `FileManager/File/<id>/Metadata`, which tells it the file's
 * tenant and storage key. File Manager writes that record when it creates a file; a user upload
 * has no File Manager record, so this writes the same record for it.
 *
 * A temporary upload never gets one: it is never delivered by URL.
 */
export const UserUploadDeliveryMetadata = createAbstraction<IUserUploadDeliveryMetadata>(
    "FileManager/UserUploadDeliveryMetadata"
);

export namespace UserUploadDeliveryMetadata {
    export type Interface = IUserUploadDeliveryMetadata;
}
