import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type {
    FileNotAuthorizedError,
    FilePersistenceError,
    InvalidFileKeyError,
    InvalidFileSizeError,
    PendingUploadLimitError
} from "~/domain/file/errors.js";
import type { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";
import type { UploadForm } from "~/domain/pendingUpload/UploadForm.js";

export interface CreateFileUploadInput {
    name: string;
    // Resolved from the name's extension when empty.
    type?: string;
    // Bytes. The upload must be exactly this size.
    size: number;
    folderId?: string;
}

export interface CreatedFileUpload {
    upload: PendingUpload;
    form: UploadForm;
}

export interface ICreateFileUploadUseCaseErrors {
    notAuthorized: FileNotAuthorizedError;
    invalidSize: InvalidFileSizeError;
    invalidKey: InvalidFileKeyError;
    limit: PendingUploadLimitError;
    persistence: FilePersistenceError;
}

type UseCaseError = ICreateFileUploadUseCaseErrors[keyof ICreateFileUploadUseCaseErrors];

/**
 * Starts an upload a client sends straight to storage, for a caller that can reach storage but not
 * Admin, such as an AI agent's sandbox. Returns where to send the bytes; the file's record is
 * created only when `CompleteFileUploadUseCase` finds them stored as declared.
 *
 * Needs File Manager write access. A user has at most `PendingUpload.OPEN_LIMIT` open at once; their
 * expired ones, and any bytes those left behind, are deleted first.
 */
export interface ICreateFileUploadUseCase {
    execute(input: CreateFileUploadInput): Promise<Result<CreatedFileUpload, UseCaseError>>;
}

export const CreateFileUploadUseCase = createAbstraction<ICreateFileUploadUseCase>(
    "FileManager/CreateFileUploadUseCase"
);

export namespace CreateFileUploadUseCase {
    export type Interface = ICreateFileUploadUseCase;
    export type Input = CreateFileUploadInput;
    export type Output = CreatedFileUpload;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CreatedFileUpload, UseCaseError>>;
}
