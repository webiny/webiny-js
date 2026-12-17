import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { UserUploadNotAuthenticatedError } from "~/domain/userUpload/errors.js";
import type { UserUploadNotFoundError } from "~/domain/userUpload/errors.js";
import type { UserUploadValidationError } from "~/domain/userUpload/errors.js";

export interface MakeUserUploadPermanentInput {
    // A temporary upload's key, `tmp/<day>/<owner>/<id>/<name>`.
    key: string;
    // The registered purpose the file is kept for, such as `avatar`.
    purpose: string;
}

export interface PermanentUserUpload {
    // `uploads/<owner>/<purpose>/<id>/<name>`.
    key: string;
    url: string;
}

export interface IMakeUserUploadPermanentUseCase {
    execute(input: MakeUserUploadPermanentInput): MakeUserUploadPermanentUseCase.Return;
}

export interface IMakeUserUploadPermanentUseCaseErrors {
    notAuthenticated: UserUploadNotAuthenticatedError;
    notFound: UserUploadNotFoundError;
    validation: UserUploadValidationError;
    persistence: FilePersistenceError;
}

type UseCaseError =
    IMakeUserUploadPermanentUseCaseErrors[keyof IMakeUserUploadPermanentUseCaseErrors];

/*
 * Moves a temporary upload of the caller's to the purpose's permanent folder, writes its delivery
 * record and returns its URL. A file is uploaded as temporary and made permanent only when it is
 * saved somewhere, so a file that is never saved is deleted with the other temporary uploads.
 *
 * The file is checked against the purpose again: a temporary upload can come from another purpose,
 * such as an AI chat attachment. Running it twice for the same key returns the same permanent file.
 */
export const MakeUserUploadPermanentUseCase = createAbstraction<IMakeUserUploadPermanentUseCase>(
    "FileManager/MakeUserUploadPermanentUseCase"
);

export namespace MakeUserUploadPermanentUseCase {
    export type Interface = IMakeUserUploadPermanentUseCase;
    export type Input = MakeUserUploadPermanentInput;
    export type Output = PermanentUserUpload;
    export type Error = UseCaseError;
    export type Return = Promise<Result<PermanentUserUpload, UseCaseError>>;
}
