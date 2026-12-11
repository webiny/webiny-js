import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";
import type { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";

export interface IUpdateFileUploadRequestRepositoryErrors {
    persistence: FileUploadRequestPersistenceError;
}

type RepositoryError =
    IUpdateFileUploadRequestRepositoryErrors[keyof IUpdateFileUploadRequestRepositoryErrors];

/** Saves an upload request's current state in the tenant scope it is resolved from. */
export interface IUpdateFileUploadRequestRepository {
    execute(request: FileUploadRequest): Promise<Result<void, RepositoryError>>;
}

export const UpdateFileUploadRequestRepository =
    createAbstraction<IUpdateFileUploadRequestRepository>("Mcp/UpdateFileUploadRequestRepository");

export namespace UpdateFileUploadRequestRepository {
    export type Interface = IUpdateFileUploadRequestRepository;
    export type Error = RepositoryError;
}

export interface IUpdateFileUploadRequestUseCaseErrors {
    persistence: FileUploadRequestPersistenceError;
}

type UseCaseError =
    IUpdateFileUploadRequestUseCaseErrors[keyof IUpdateFileUploadRequestUseCaseErrors];

/** Saves an upload request's current state, in the root tenant whichever tenant's scope this is used from. */
export interface IUpdateFileUploadRequestUseCase {
    execute(request: FileUploadRequest): Promise<Result<void, UseCaseError>>;
}

export const UpdateFileUploadRequestUseCase = createAbstraction<IUpdateFileUploadRequestUseCase>(
    "Mcp/UpdateFileUploadRequestUseCase"
);

export namespace UpdateFileUploadRequestUseCase {
    export type Interface = IUpdateFileUploadRequestUseCase;
    export type Error = UseCaseError;
}
