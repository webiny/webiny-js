import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";
import type { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";

export interface IListFileUploadRequestsRepositoryErrors {
    persistence: FileUploadRequestPersistenceError;
}

type RepositoryError =
    IListFileUploadRequestsRepositoryErrors[keyof IListFileUploadRequestsRepositoryErrors];

/** Every upload request made of one person, expired and answered ones included, in the tenant scope it is resolved from. */
export interface IListFileUploadRequestsRepository {
    execute(identityId: string): Promise<Result<FileUploadRequest[], RepositoryError>>;
}

export const ListFileUploadRequestsRepository =
    createAbstraction<IListFileUploadRequestsRepository>("Mcp/ListFileUploadRequestsRepository");

export namespace ListFileUploadRequestsRepository {
    export type Interface = IListFileUploadRequestsRepository;
    export type Error = RepositoryError;
}

export interface IListFileUploadRequestsUseCaseErrors {
    persistence: FileUploadRequestPersistenceError;
}

type UseCaseError =
    IListFileUploadRequestsUseCaseErrors[keyof IListFileUploadRequestsUseCaseErrors];

/** Every upload request made of one person, from the root tenant whichever tenant's scope this is used from. */
export interface IListFileUploadRequestsUseCase {
    execute(identityId: string): Promise<Result<FileUploadRequest[], UseCaseError>>;
}

export const ListFileUploadRequestsUseCase = createAbstraction<IListFileUploadRequestsUseCase>(
    "Mcp/ListFileUploadRequestsUseCase"
);

export namespace ListFileUploadRequestsUseCase {
    export type Interface = IListFileUploadRequestsUseCase;
    export type Error = UseCaseError;
}
