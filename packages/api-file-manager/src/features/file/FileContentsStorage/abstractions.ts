import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FileAlreadyExistsError, FilePersistenceError } from "~/domain/file/errors.js";
import type { FolderPrefix } from "~/domain/file/FolderPrefix.js";

export interface FileContentsStoragePutInput {
    /** The file's key, relative to the current tenant's files (`<id>/<name>`). */
    key: string;
    contents: Buffer;
    contentType: string;
}

/** What is stored under a key, without reading it. */
export interface FileContentsStat {
    size: number;
    // `null` where the storage doesn't keep a content type (standalone's object storage).
    contentType: string | null;
}

export interface IFileContentsStorage {
    /**
     * Writes the bytes under the key. Never overwrites: when something is already stored under
     * the key, nothing is written and it fails with `alreadyExists`.
     */
    put(input: FileContentsStoragePutInput): Promise<Result<void, PutError>>;

    /** Deletes the bytes stored under the key. A key with nothing stored under it is not an error. */
    delete(key: string): Promise<Result<void, DeleteError>>;

    /**
     * Deletes everything stored under a folder of the current tenant's files. An empty folder is
     * not an error. `FolderPrefix` only holds a folder below the tenant's files, so a mistake can
     * never delete all of them.
     */
    deletePrefix(prefix: FolderPrefix): Promise<Result<void, DeleteError>>;

    /**
     * The size and content type of what is stored under the key, or `null` when nothing is. Lets a
     * caller check bytes a client uploaded straight to storage before it creates their record.
     */
    stat(key: string): Promise<Result<FileContentsStat | null, StatError>>;

    /** The bytes stored under the key, or `null` when nothing is. Read whole, into memory. */
    read(key: string): Promise<Result<Buffer | null, ReadError>>;
}

export interface IFileContentsStoragePutErrors {
    alreadyExists: FileAlreadyExistsError;
    persistence: FilePersistenceError;
}

export interface IFileContentsStorageDeleteErrors {
    persistence: FilePersistenceError;
}

export interface IFileContentsStorageStatErrors {
    persistence: FilePersistenceError;
}

export interface IFileContentsStorageReadErrors {
    persistence: FilePersistenceError;
}

type PutError = IFileContentsStoragePutErrors[keyof IFileContentsStoragePutErrors];
type DeleteError = IFileContentsStorageDeleteErrors[keyof IFileContentsStorageDeleteErrors];
type StatError = IFileContentsStorageStatErrors[keyof IFileContentsStorageStatErrors];
type ReadError = IFileContentsStorageReadErrors[keyof IFileContentsStorageReadErrors];

/**
 * Where File Manager keeps the current tenant's file bytes. Storage packages
 * (`api-file-manager-s3`, `api-file-manager-standalone`) implement it.
 *
 * Internal: it checks neither permissions nor size limits, and creates no file record.
 * Use `StoreFileUseCase` instead.
 */
export const FileContentsStorage = createAbstraction<IFileContentsStorage>(
    "FileManager/FileContentsStorage"
);

export namespace FileContentsStorage {
    export type Interface = IFileContentsStorage;
    export type PutInput = FileContentsStoragePutInput;
    export type PutError = IFileContentsStoragePutErrors[keyof IFileContentsStoragePutErrors];
    export type DeleteError =
        IFileContentsStorageDeleteErrors[keyof IFileContentsStorageDeleteErrors];
    export type Stat = FileContentsStat;
    export type StatError = IFileContentsStorageStatErrors[keyof IFileContentsStorageStatErrors];
    export type ReadError = IFileContentsStorageReadErrors[keyof IFileContentsStorageReadErrors];
}
