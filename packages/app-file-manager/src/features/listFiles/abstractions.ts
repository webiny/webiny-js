import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { FmListMeta } from "@webiny/sdk";
import type { FileNotAuthorizedError } from "~/domain/file/errors.js";
import type { FmFile } from "../shared/types.js";

// Gateway — performs the API call via @webiny/sdk.
export interface ListFilesGatewayParams {
    search?: string;
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
}

export interface ListFilesGatewayResult {
    data: FmFile[];
    meta: FmListMeta;
}

export interface IListFilesGateway {
    execute(params: ListFilesGatewayParams): Promise<ListFilesGatewayResult>;
}

export const ListFilesGateway = createAbstraction<IListFilesGateway>("ListFilesGateway");

export namespace ListFilesGateway {
    export type Interface = IListFilesGateway;
    export type Params = ListFilesGatewayParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ListFilesGatewayResult>;
}

// Repository — manages cached file list state and delegates I/O to the gateway.
export interface IListFilesRepositoryErrors {
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IListFilesRepositoryErrors[keyof IListFilesRepositoryErrors];

export interface IListFilesRepository {
    execute(
        params: ListFilesGatewayParams
    ): Promise<Result<ListFilesGatewayResult, RepositoryError>>;
}

export const ListFilesRepository = createAbstraction<IListFilesRepository>("ListFilesRepository");

export namespace ListFilesRepository {
    export type Interface = IListFilesRepository;
    export type Params = ListFilesGatewayParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ListFilesGatewayResult, RepositoryError>>;
}

// UseCase — orchestrates a single list-files operation.
export interface ListFilesUseCaseParams {
    search?: string;
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
}

export interface ListFilesUseCaseResult {
    data: FmFile[];
    meta: FmListMeta;
}

export interface IListFilesErrors {
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListFilesErrors[keyof IListFilesErrors];

export interface IListFilesUseCase {
    execute(params: ListFilesUseCaseParams): Promise<Result<ListFilesUseCaseResult, UseCaseError>>;
}

export const ListFilesUseCase = createAbstraction<IListFilesUseCase>("ListFilesUseCase");

export namespace ListFilesUseCase {
    export type Interface = IListFilesUseCase;
    export type Params = ListFilesUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ListFilesUseCaseResult, UseCaseError>>;
}
