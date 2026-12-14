import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FileUploadRequestNotFoundError } from "~/api/domain/errors.js";
import type { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";
import type { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";

export interface IGetFileUploadRequestRepositoryErrors {
    notFound: FileUploadRequestNotFoundError;
    persistence: FileUploadRequestPersistenceError;
}

type RepositoryError =
    IGetFileUploadRequestRepositoryErrors[keyof IGetFileUploadRequestRepositoryErrors];

/** An upload request of the tenant scope it is resolved from; fails with `notFound` when there is none. An expired one is returned too: callers say what expiry means for them. */
export interface IGetFileUploadRequestRepository {
    execute(id: string): Promise<Result<FileUploadRequest, RepositoryError>>;
}

export const GetFileUploadRequestRepository = createAbstraction<IGetFileUploadRequestRepository>(
    "Mcp/GetFileUploadRequestRepository"
);

export namespace GetFileUploadRequestRepository {
    export type Interface = IGetFileUploadRequestRepository;
    export type Error = RepositoryError;
}

export interface IGetFileUploadRequestUseCaseErrors {
    notFound: FileUploadRequestNotFoundError;
    persistence: FileUploadRequestPersistenceError;
}

type UseCaseError = IGetFileUploadRequestUseCaseErrors[keyof IGetFileUploadRequestUseCaseErrors];

/** An upload request by id; fails with `notFound` when there is none. Reads the root tenant, whichever tenant's scope this is used from. */
export interface IGetFileUploadRequestUseCase {
    execute(id: string): Promise<Result<FileUploadRequest, UseCaseError>>;
}

export const GetFileUploadRequestUseCase = createAbstraction<IGetFileUploadRequestUseCase>(
    "Mcp/GetFileUploadRequestUseCase"
);

export namespace GetFileUploadRequestUseCase {
    export type Interface = IGetFileUploadRequestUseCase;
    export type Error = UseCaseError;
}
