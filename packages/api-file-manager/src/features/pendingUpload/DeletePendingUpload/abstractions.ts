import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";

export interface IDeletePendingUploadRepositoryErrors {
    persistence: FilePersistenceError;
}

type RepositoryError =
    IDeletePendingUploadRepositoryErrors[keyof IDeletePendingUploadRepositoryErrors];

/** Deletes a pending upload's record, not its bytes. One that is already gone is not an error. */
export interface IDeletePendingUploadRepository {
    execute(id: string): Promise<Result<void, RepositoryError>>;
}

export const DeletePendingUploadRepository = createAbstraction<IDeletePendingUploadRepository>(
    "FileManager/DeletePendingUploadRepository"
);

export namespace DeletePendingUploadRepository {
    export type Interface = IDeletePendingUploadRepository;
    export type Error = RepositoryError;
}
