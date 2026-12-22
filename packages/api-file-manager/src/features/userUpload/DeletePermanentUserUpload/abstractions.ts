import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { UserUploadNotFoundError } from "~/domain/userUpload/errors.js";

export interface IDeletePermanentUserUploadUseCase {
    /** The key of a permanent upload, `uploads/<owner>/<purpose>/<id>/<name>`. */
    execute(key: string): DeletePermanentUserUploadUseCase.Return;
}

export interface IDeletePermanentUserUploadUseCaseErrors {
    notFound: UserUploadNotFoundError;
    persistence: FilePersistenceError;
}

type UseCaseError =
    IDeletePermanentUserUploadUseCaseErrors[keyof IDeletePermanentUserUploadUseCaseErrors];

/**
 * Deletes one permanent user upload: its folder, with the resized copies asset delivery wrote
 * beside the file, and its delivery metadata.
 *
 * It deletes nothing unless the stored delivery metadata is this tenant's record for exactly this
 * key. A key that carries another file's id, or that was never uploaded, fails as `notFound`. Who
 * may delete which upload is the caller's decision.
 */
export const DeletePermanentUserUploadUseCase =
    createAbstraction<IDeletePermanentUserUploadUseCase>(
        "FileManager/DeletePermanentUserUploadUseCase"
    );

export namespace DeletePermanentUserUploadUseCase {
    export type Interface = IDeletePermanentUserUploadUseCase;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
