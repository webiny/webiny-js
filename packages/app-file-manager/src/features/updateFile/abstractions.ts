import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FileNotAuthorizedError } from "~/domain/file/errors.js";
import type { FileNotFoundError } from "~/domain/file/errors.js";
import type { FmFile } from "../shared/types.js";

// Gateway — performs the API call via @webiny/sdk.
export interface UpdateFileGatewayParams {
    id: string;
    data: UpdateFileData;
    fields: string[];
}

export interface UpdateFileData {
    name?: string;
    tags?: string[];
    metadata?: Record<string, any>;
    accessControl?: { type: "public" | "private-authenticated" };
    location?: { folderId: string };
    [key: string]: any;
}

export interface IUpdateFileGateway {
    execute(params: UpdateFileGatewayParams): Promise<FmFile>;
}

export const UpdateFileGateway = createAbstraction<IUpdateFileGateway>("UpdateFileGateway");

export namespace UpdateFileGateway {
    export type Interface = IUpdateFileGateway;
    export type Params = UpdateFileGatewayParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<FmFile>;
}

// Repository — delegates I/O to the gateway and updates the shared cache.
export interface IUpdateFileRepositoryErrors {
    notFound: FileNotFoundError;
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IUpdateFileRepositoryErrors[keyof IUpdateFileRepositoryErrors];

export interface IUpdateFileRepository {
    execute(params: UpdateFileGatewayParams): Promise<Result<FmFile, RepositoryError>>;
}

export const UpdateFileRepository =
    createAbstraction<IUpdateFileRepository>("UpdateFileRepository");

export namespace UpdateFileRepository {
    export type Interface = IUpdateFileRepository;
    export type Params = UpdateFileGatewayParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<FmFile, RepositoryError>>;
}

// UseCase — orchestrates a single update-file operation.
export interface UpdateFileUseCaseParams {
    id: string;
    data: UpdateFileData;
}

export interface IUpdateFileErrors {
    notFound: FileNotFoundError;
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IUpdateFileErrors[keyof IUpdateFileErrors];

export interface IUpdateFileUseCase {
    execute(params: UpdateFileUseCaseParams): Promise<Result<FmFile, UseCaseError>>;
}

export const UpdateFileUseCase = createAbstraction<IUpdateFileUseCase>("UpdateFileUseCase");

export namespace UpdateFileUseCase {
    export type Interface = IUpdateFileUseCase;
    export type Params = UpdateFileUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<FmFile, UseCaseError>>;
}
