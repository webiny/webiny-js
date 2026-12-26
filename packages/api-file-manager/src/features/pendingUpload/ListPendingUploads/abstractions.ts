import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FilePersistenceError } from "~/domain/file/errors.js";
import type { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";

export interface IListPendingUploadsRepositoryErrors {
    persistence: FilePersistenceError;
}

type RepositoryError =
    IListPendingUploadsRepositoryErrors[keyof IListPendingUploadsRepositoryErrors];

/** Every pending upload one identity started in the current tenant, expired ones included. */
export interface IListPendingUploadsRepository {
    execute(createdById: string): Promise<Result<PendingUpload[], RepositoryError>>;
}

export const ListPendingUploadsRepository = createAbstraction<IListPendingUploadsRepository>(
    "FileManager/ListPendingUploadsRepository"
);

export namespace ListPendingUploadsRepository {
    export type Interface = IListPendingUploadsRepository;
    export type Error = RepositoryError;
}
