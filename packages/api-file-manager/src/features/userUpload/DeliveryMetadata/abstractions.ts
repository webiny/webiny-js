import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { FileData } from "~/features/upload/types.js";

export interface IUserUploadDeliveryMetadata {
    /** Lets asset delivery find the file by URL. Written when the upload payload is issued. */
    write(file: FileData): Promise<Result<void, FilePersistenceError>>;
    /**
     * Whether the stored record is the one for the file under this key, in the current tenant. A
     * key carrying another file's id, or another tenant's, is not.
     */
    isStoredFor(key: string): Promise<Result<boolean, FilePersistenceError>>;
    /** The tenant that stores the file under this key, in any tenant, or `null` when none does. */
    findTenantOf(key: string): Promise<Result<string | null, FilePersistenceError>>;
    /** Stops asset delivery from finding the file. Call it when the file is deleted. */
    delete(fileId: string): Promise<Result<void, FilePersistenceError>>;
}

/**
 * The delivery metadata of a user's permanent upload. Asset delivery, on S3 and on standalone,
 * finds a file by URL only through this record, which tells it the file's tenant and storage key.
 * File Manager writes it when it creates a file; a user upload has no File Manager record, so this
 * writes the same record for it.
 *
 * A temporary upload never gets one: it is never delivered by URL.
 */
export const UserUploadDeliveryMetadata = createAbstraction<IUserUploadDeliveryMetadata>(
    "FileManager/UserUploadDeliveryMetadata"
);

export namespace UserUploadDeliveryMetadata {
    export type Interface = IUserUploadDeliveryMetadata;
}
