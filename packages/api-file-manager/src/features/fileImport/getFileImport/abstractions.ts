import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FileImportDto } from "~/domain/fileImport/types.js";
import type { FileImportNotFoundError } from "~/domain/fileImport/errors.js";
import type { FileImportPersistenceError } from "~/domain/fileImport/errors.js";
import type { GetFileUseCase } from "~/features/file/GetFile/abstractions.js";

export interface IGetFileImportUseCaseErrors {
    notFound: FileImportNotFoundError;
    persistence: FileImportPersistenceError;
    // Reading the imported File: it may have been deleted since, or the identity may not read files.
    file: GetFileUseCase.Error;
}

type UseCaseError = IGetFileImportUseCaseErrors[keyof IGetFileImportUseCaseErrors];

/**
 * How an import the current identity started is going: running, done with the File it created, or
 * failed with the reason. Another identity's import is NotFound, as is any task that isn't an import.
 */
export interface IGetFileImportUseCase {
    execute(id: string): Promise<Result<FileImportDto, UseCaseError>>;
}

export const GetFileImportUseCase = createAbstraction<IGetFileImportUseCase>(
    "FileManager/GetFileImportUseCase"
);

export namespace GetFileImportUseCase {
    export type Interface = IGetFileImportUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<FileImportDto, UseCaseError>>;
}
