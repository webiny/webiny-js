import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";

/** A file uploaded without File Manager. It has no File Manager record, only a storage key. */
export interface UserUpload {
    id: string;
    key: string;
    name: string;
    type: string;
    size: number;
    /** Where a permanent file is delivered once uploaded. `null` for a temporary one. */
    url: string | null;
}

export interface UserUploadProgress {
    sent: number;
    total: number;
    percentage: number;
}

export interface UploadUserFileParams {
    /** The upload purpose registered on the API, such as `avatar`. */
    purpose: string;
    file: File;
    onProgress?: (progress: UserUploadProgress) => void;
    signal?: AbortSignal;
}

// Gateway: the two calls, through the SDK. A payload from the API, then the file to storage.
export interface IUploadUserFileGateway {
    execute(params: UploadUserFileParams): Promise<UserUpload>;
}

export const UploadUserFileGateway =
    createAbstraction<IUploadUserFileGateway>("UploadUserFileGateway");

export namespace UploadUserFileGateway {
    export type Interface = IUploadUserFileGateway;
    export type Params = UploadUserFileParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<UserUpload>;
}

export interface IUploadUserFileRepositoryErrors {
    domain: DomainError;
}

type RepositoryError = IUploadUserFileRepositoryErrors[keyof IUploadUserFileRepositoryErrors];

export interface IUploadUserFileRepository {
    execute(params: UploadUserFileParams): Promise<Result<UserUpload, RepositoryError>>;
}

export const UploadUserFileRepository = createAbstraction<IUploadUserFileRepository>(
    "UploadUserFileRepository"
);

export namespace UploadUserFileRepository {
    export type Interface = IUploadUserFileRepository;
    export type Params = UploadUserFileParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<UserUpload, RepositoryError>>;
}

export interface IUploadUserFileUseCaseErrors {
    domain: DomainError;
}

type UseCaseError = IUploadUserFileUseCaseErrors[keyof IUploadUserFileUseCaseErrors];

export interface IUploadUserFileUseCase {
    execute(params: UploadUserFileParams): Promise<Result<UserUpload, UseCaseError>>;
}

/**
 * Uploads a file for a purpose without File Manager, into the signed-in user's own folder. It
 * needs no File Manager permission, and the file never shows in File Manager.
 */
export const UploadUserFileUseCase =
    createAbstraction<IUploadUserFileUseCase>("UploadUserFileUseCase");

export namespace UploadUserFileUseCase {
    export type Interface = IUploadUserFileUseCase;
    export type Params = UploadUserFileParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<UserUpload, UseCaseError>>;
}
