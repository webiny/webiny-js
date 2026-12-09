import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FileImport } from "~/domain/fileImport/FileImport.js";
import type { ImportFileFromUrlTaskInput } from "~/domain/fileImport/types.js";
import type { FileImportNotFoundError } from "~/domain/fileImport/errors.js";
import type { FileImportPersistenceError } from "~/domain/fileImport/errors.js";

/**
 * Where imports live: each one is a background task of its own, in the current tenant, created by
 * whoever started it.
 */
export interface IFileImportRepository {
    // Starts the task that downloads and stores the file, as the current identity.
    start(
        input: ImportFileFromUrlTaskInput
    ): Promise<Result<FileImport, FileImportPersistenceError>>;
    // Fails with NotFound for an unknown ID, and for a task that isn't an import.
    get(
        id: string
    ): Promise<Result<FileImport, FileImportNotFoundError | FileImportPersistenceError>>;
    // The imports this identity started that haven't finished yet.
    listActive(identityId: string): Promise<Result<FileImport[], FileImportPersistenceError>>;
}

export const FileImportRepository = createAbstraction<IFileImportRepository>(
    "FileManager/FileImportRepository"
);

export namespace FileImportRepository {
    export type Interface = IFileImportRepository;
}
