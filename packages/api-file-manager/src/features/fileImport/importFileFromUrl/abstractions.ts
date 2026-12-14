import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FileNotAuthorizedError } from "~/domain/file/errors.js";
import type { FileImportStatus } from "~/domain/fileImport/FileImport.js";
import type { FileImportInvalidUrlError } from "~/domain/fileImport/errors.js";
import type { FileImportLimitReachedError } from "~/domain/fileImport/errors.js";
import type { FileImportPersistenceError } from "~/domain/fileImport/errors.js";

export interface ImportFileFromUrlInput {
    url: string;
    // The File's name; the URL's last path segment when left out.
    name?: string;
    // Defaults to the root folder.
    folderId?: string;
}

export interface StartedFileImport {
    id: string;
    status: FileImportStatus;
}

export interface IImportFileFromUrlUseCaseErrors {
    notAuthorized: FileNotAuthorizedError;
    invalidUrl: FileImportInvalidUrlError;
    limitReached: FileImportLimitReachedError;
    persistence: FileImportPersistenceError;
}

type UseCaseError = IImportFileFromUrlUseCaseErrors[keyof IImportFileFromUrlUseCaseErrors];

/**
 * Starts importing a file from a public `https` URL into File Manager, as the current identity.
 * Webiny downloads it itself, in the background; `GetFileImportUseCase` reports how it went. Only
 * the URL's form is checked here: where it points is checked when it's downloaded.
 */
export interface IImportFileFromUrlUseCase {
    execute(input: ImportFileFromUrlInput): Promise<Result<StartedFileImport, UseCaseError>>;
}

export const ImportFileFromUrlUseCase = createAbstraction<IImportFileFromUrlUseCase>(
    "FileManager/ImportFileFromUrlUseCase"
);

export namespace ImportFileFromUrlUseCase {
    export type Interface = IImportFileFromUrlUseCase;
    export type Input = ImportFileFromUrlInput;
    export type Started = StartedFileImport;
    export type Error = UseCaseError;
    export type Return = Promise<Result<StartedFileImport, UseCaseError>>;
}
