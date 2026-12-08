import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";

export interface IGetPendingUploadRepositoryErrors {
    persistence: FilePersistenceError;
}

type RepositoryError = IGetPendingUploadRepositoryErrors[keyof IGetPendingUploadRepositoryErrors];

/**
 * A pending upload of the current tenant, or `null` when there is none with that id. An expired
 * one is returned too: whoever completes it decides what expiry means.
 */
export interface IGetPendingUploadRepository {
    execute(id: string): Promise<Result<PendingUpload | null, RepositoryError>>;
}

export const GetPendingUploadRepository = createAbstraction<IGetPendingUploadRepository>(
    "FileManager/GetPendingUploadRepository"
);

export namespace GetPendingUploadRepository {
    export type Interface = IGetPendingUploadRepository;
    export type Error = RepositoryError;
}
