import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsMetaResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";

// Extension point for field selection

export interface IListEntriesGraphQLFieldSelection {
    getSelection(): string[];
}

export const ListEntriesGraphQLFieldSelection =
    createAbstraction<IListEntriesGraphQLFieldSelection>("ListEntriesGraphQLFieldSelection");

export namespace ListEntriesGraphQLFieldSelection {
    export type Interface = IListEntriesGraphQLFieldSelection;
}

// Gateway

export interface IListEntriesGatewayParams {
    model: CmsModel;
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
    search?: string;
}

export interface IListEntriesGatewayResult {
    data: CmsContentEntry[];
    meta: CmsMetaResponse;
}

export interface IListEntriesGateway {
    execute(params: IListEntriesGatewayParams): Promise<IListEntriesGatewayResult>;
}

export const ListEntriesGateway = createAbstraction<IListEntriesGateway>("ListEntriesGateway");

export namespace ListEntriesGateway {
    export type Interface = IListEntriesGateway;
    export type Params = IListEntriesGatewayParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListEntriesGatewayResult>;
}

// Repository

export interface IListEntriesRepositoryParams {
    model: CmsModel;
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
    search?: string;
}

export interface IListEntriesRepositoryResult {
    data: CmsContentEntry[];
    meta: CmsMetaResponse;
}

export interface IListEntriesRepositoryErrors {
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IListEntriesRepositoryErrors[keyof IListEntriesRepositoryErrors];

export interface IListEntriesRepository {
    execute(
        params: IListEntriesRepositoryParams
    ): Promise<Result<IListEntriesRepositoryResult, RepositoryError>>;
}

export const ListEntriesRepository =
    createAbstraction<IListEntriesRepository>("ListEntriesRepository");

export namespace ListEntriesRepository {
    export type Interface = IListEntriesRepository;
    export type Params = IListEntriesRepositoryParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IListEntriesRepositoryResult, RepositoryError>>;
}

// UseCase

export interface IListEntriesUseCaseParams {
    model: CmsModel;
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
    search?: string;
}

export interface IListEntriesUseCaseResult {
    data: CmsContentEntry[];
    meta: CmsMetaResponse;
}

export interface IListEntriesErrors {
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListEntriesErrors[keyof IListEntriesErrors];

export interface IListEntriesUseCase {
    execute(
        params: IListEntriesUseCaseParams
    ): Promise<Result<IListEntriesUseCaseResult, UseCaseError>>;
}

export const ListEntriesUseCase = createAbstraction<IListEntriesUseCase>("ListEntriesUseCase");

export namespace ListEntriesUseCase {
    export type Interface = IListEntriesUseCase;
    export type Params = IListEntriesUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListEntriesUseCaseResult, UseCaseError>>;
}
