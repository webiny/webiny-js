import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";

export interface ICreatePendingUploadRepositoryErrors {
    persistence: FilePersistenceError;
}

type RepositoryError =
    ICreatePendingUploadRepositoryErrors[keyof ICreatePendingUploadRepositoryErrors];

/** Stores a new pending upload in the current tenant. */
export interface ICreatePendingUploadRepository {
    execute(upload: PendingUpload): Promise<Result<void, RepositoryError>>;
}

export const CreatePendingUploadRepository = createAbstraction<ICreatePendingUploadRepository>(
    "FileManager/CreatePendingUploadRepository"
);

export namespace CreatePendingUploadRepository {
    export type Interface = ICreatePendingUploadRepository;
    export type Error = RepositoryError;
}
