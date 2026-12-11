import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { PendingUploadNotFoundError } from "~/domain/file/errors.js";
import type { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";

export interface IGetPendingUploadRepositoryErrors {
    notFound: PendingUploadNotFoundError;
    persistence: FilePersistenceError;
}

type RepositoryError = IGetPendingUploadRepositoryErrors[keyof IGetPendingUploadRepositoryErrors];

/**
 * A pending upload of the current tenant; fails with `notFound` when there is none with that id.
 * An expired one is returned too: whoever completes it decides what expiry means.
 */
export interface IGetPendingUploadRepository {
    execute(id: string): Promise<Result<PendingUpload, RepositoryError>>;
}

export const GetPendingUploadRepository = createAbstraction<IGetPendingUploadRepository>(
    "FileManager/GetPendingUploadRepository"
);

export namespace GetPendingUploadRepository {
    export type Interface = IGetPendingUploadRepository;
    export type Error = RepositoryError;
}
