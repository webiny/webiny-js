import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";

export interface IUpdatePendingUploadRepositoryErrors {
    persistence: FilePersistenceError;
}

type RepositoryError =
    IUpdatePendingUploadRepositoryErrors[keyof IUpdatePendingUploadRepositoryErrors];

/** Stores the new state of an existing pending upload. Its expiry stays as it was created. */
export interface IUpdatePendingUploadRepository {
    execute(upload: PendingUpload): Promise<Result<void, RepositoryError>>;
}

export const UpdatePendingUploadRepository = createAbstraction<IUpdatePendingUploadRepository>(
    "FileManager/UpdatePendingUploadRepository"
);

export namespace UpdatePendingUploadRepository {
    export type Interface = IUpdatePendingUploadRepository;
    export type Error = RepositoryError;
}
