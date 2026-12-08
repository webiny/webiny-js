import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FileNotAuthorizedError } from "~/domain/file/errors.js";
import type { FileNotFoundError } from "~/domain/file/errors.js";
import type { FmFile } from "../shared/types.js";

// Gateway — performs the API call via @webiny/sdk.
export interface GetFileGatewayParams {
    id: string;
}

export interface IGetFileGateway {
    /** Resolves to `null` when the API returns no file and no error. */
    execute(params: GetFileGatewayParams): Promise<FmFile | null>;
}

export const GetFileGateway = createAbstraction<IGetFileGateway>("GetFileGateway");

export namespace GetFileGateway {
    export type Interface = IGetFileGateway;
    export type Params = GetFileGatewayParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FmFile | null>;
}

// Repository — delegates I/O to the gateway.
export interface IGetFileRepositoryErrors {
    notFound: FileNotFoundError;
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetFileRepositoryErrors[keyof IGetFileRepositoryErrors];

export interface IGetFileRepository {
    execute(params: GetFileGatewayParams): Promise<Result<FmFile, RepositoryError>>;
}

export const GetFileRepository = createAbstraction<IGetFileRepository>("GetFileRepository");

export namespace GetFileRepository {
    export type Interface = IGetFileRepository;
    export type Params = GetFileGatewayParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<FmFile, RepositoryError>>;
}

// UseCase — orchestrates a single get-file operation.
export interface GetFileUseCaseParams {
    id: string;
}

export interface IGetFileErrors {
    notFound: FileNotFoundError;
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetFileErrors[keyof IGetFileErrors];

export interface IGetFileUseCase {
    execute(params: GetFileUseCaseParams): Promise<Result<FmFile, UseCaseError>>;
}

export const GetFileUseCase = createAbstraction<IGetFileUseCase>("GetFileUseCase");

export namespace GetFileUseCase {
    export type Interface = IGetFileUseCase;
    export type Params = GetFileUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<FmFile, UseCaseError>>;
}
