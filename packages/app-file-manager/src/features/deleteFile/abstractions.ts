import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FileNotAuthorizedError } from "~/domain/file/errors.js";
import type { FileNotFoundError } from "~/domain/file/errors.js";

// Gateway — performs the API call via @webiny/sdk.
export interface DeleteFileGatewayParams {
    id: string;
}

export interface IDeleteFileGateway {
    execute(params: DeleteFileGatewayParams): Promise<boolean>;
}

export const DeleteFileGateway = createAbstraction<IDeleteFileGateway>("DeleteFileGateway");

export namespace DeleteFileGateway {
    export type Interface = IDeleteFileGateway;
    export type Params = DeleteFileGatewayParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<boolean>;
}

// Repository — delegates I/O to the gateway and removes the file from the shared cache.
export interface IDeleteFileRepositoryErrors {
    notFound: FileNotFoundError;
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IDeleteFileRepositoryErrors[keyof IDeleteFileRepositoryErrors];

export interface IDeleteFileRepository {
    execute(params: DeleteFileGatewayParams): Promise<Result<void, RepositoryError>>;
}

export const DeleteFileRepository =
    createAbstraction<IDeleteFileRepository>("DeleteFileRepository");

export namespace DeleteFileRepository {
    export type Interface = IDeleteFileRepository;
    export type Params = DeleteFileGatewayParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// UseCase — orchestrates a single delete-file operation.
export interface DeleteFileUseCaseParams {
    id: string;
}

export interface IDeleteFileErrors {
    notFound: FileNotFoundError;
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IDeleteFileErrors[keyof IDeleteFileErrors];

export interface IDeleteFileUseCase {
    execute(params: DeleteFileUseCaseParams): Promise<Result<void, UseCaseError>>;
}

export const DeleteFileUseCase = createAbstraction<IDeleteFileUseCase>("DeleteFileUseCase");

export namespace DeleteFileUseCase {
    export type Interface = IDeleteFileUseCase;
    export type Params = DeleteFileUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
