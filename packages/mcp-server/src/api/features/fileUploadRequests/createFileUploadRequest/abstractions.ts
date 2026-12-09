import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FileUploadRequestPersistenceError } from "~/api/domain/errors.js";
import type { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";

export interface ICreateFileUploadRequestRepositoryErrors {
    persistence: FileUploadRequestPersistenceError;
}

type RepositoryError =
    ICreateFileUploadRequestRepositoryErrors[keyof ICreateFileUploadRequestRepositoryErrors];

/** Stores a new upload request in the tenant scope it is resolved from. `CreateFileUploadRequestUseCase` resolves it from root's. */
export interface ICreateFileUploadRequestRepository {
    execute(request: FileUploadRequest): Promise<Result<void, RepositoryError>>;
}

export const CreateFileUploadRequestRepository =
    createAbstraction<ICreateFileUploadRequestRepository>("Mcp/CreateFileUploadRequestRepository");

export namespace CreateFileUploadRequestRepository {
    export type Interface = ICreateFileUploadRequestRepository;
    export type Error = RepositoryError;
}

export interface ICreateFileUploadRequestUseCaseErrors {
    persistence: FileUploadRequestPersistenceError;
}

type UseCaseError =
    ICreateFileUploadRequestUseCaseErrors[keyof ICreateFileUploadRequestUseCaseErrors];

/** Stores a new upload request. Upload requests live in the root tenant, whichever tenant's scope this is used from. */
export interface ICreateFileUploadRequestUseCase {
    execute(request: FileUploadRequest): Promise<Result<void, UseCaseError>>;
}

export const CreateFileUploadRequestUseCase = createAbstraction<ICreateFileUploadRequestUseCase>(
    "Mcp/CreateFileUploadRequestUseCase"
);

export namespace CreateFileUploadRequestUseCase {
    export type Interface = ICreateFileUploadRequestUseCase;
    export type Error = UseCaseError;
}
