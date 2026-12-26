import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { File } from "~/domain/file/types.js";
import type { CreateFileUseCase } from "~/features/file/CreateFile/abstractions.js";
import type {
    FilePersistenceError,
    PendingUploadMismatchError,
    PendingUploadNotFoundError,
    PendingUploadNotUploadedError
} from "~/domain/file/errors.js";

export interface CompletedFileUpload {
    file: File;
    // The file's URL, ready to use.
    url: string;
}

export interface ICompleteFileUploadUseCaseErrors {
    notFound: PendingUploadNotFoundError;
    notUploaded: PendingUploadNotUploadedError;
    mismatch: PendingUploadMismatchError;
    createFile: CreateFileUseCase.Error;
    persistence: FilePersistenceError;
}

type UseCaseError = ICompleteFileUploadUseCaseErrors[keyof ICompleteFileUploadUseCaseErrors];

/**
 * Finishes an upload `CreateFileUploadUseCase` started: creates the file's record, but only when
 * storage holds bytes of exactly the declared size (and type, where storage keeps one).
 *
 * Only the identity that started it can complete it, and only before it expires. Nothing stored
 * yet is an error the client can fix by uploading and trying again; bytes that don't match are
 * deleted along with the upload.
 */
export interface ICompleteFileUploadUseCase {
    execute(id: string): Promise<Result<CompletedFileUpload, UseCaseError>>;
}

export const CompleteFileUploadUseCase = createAbstraction<ICompleteFileUploadUseCase>(
    "FileManager/CompleteFileUploadUseCase"
);

export namespace CompleteFileUploadUseCase {
    export type Interface = ICompleteFileUploadUseCase;
    export type Output = CompletedFileUpload;
    export type Error = UseCaseError;
    export type Return = Promise<Result<CompletedFileUpload, UseCaseError>>;
}
