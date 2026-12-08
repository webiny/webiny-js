import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { CmsContentEntry } from "~/types.js";
import type { CmsMetaResponse } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";

export interface IListDeletedEntriesParams {
    model: CmsModel;
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
    search?: string;
}

export interface IListDeletedEntriesResult {
    data: CmsContentEntry[];
    meta: CmsMetaResponse;
}

// Gateway

export interface IListDeletedEntriesGateway {
    execute(params: IListDeletedEntriesParams): Promise<IListDeletedEntriesResult>;
}

export const ListDeletedEntriesGateway = createAbstraction<IListDeletedEntriesGateway>(
    "ListDeletedEntriesGateway"
);

export namespace ListDeletedEntriesGateway {
    export type Interface = IListDeletedEntriesGateway;
    export type Params = IListDeletedEntriesParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListDeletedEntriesResult>;
}

// Repository

export interface IListDeletedEntriesRepositoryErrors {
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    IListDeletedEntriesRepositoryErrors[keyof IListDeletedEntriesRepositoryErrors];

export interface IListDeletedEntriesRepository {
    execute(
        params: IListDeletedEntriesParams
    ): Promise<Result<IListDeletedEntriesResult, RepositoryError>>;
}

export const ListDeletedEntriesRepository = createAbstraction<IListDeletedEntriesRepository>(
    "ListDeletedEntriesRepository"
);

export namespace ListDeletedEntriesRepository {
    export type Interface = IListDeletedEntriesRepository;
    export type Params = IListDeletedEntriesParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IListDeletedEntriesResult, RepositoryError>>;
}

// UseCase

export interface IListDeletedEntriesErrors {
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListDeletedEntriesErrors[keyof IListDeletedEntriesErrors];

export interface IListDeletedEntriesUseCase {
    execute(
        params: IListDeletedEntriesParams
    ): Promise<Result<IListDeletedEntriesResult, UseCaseError>>;
}

export const ListDeletedEntriesUseCase = createAbstraction<IListDeletedEntriesUseCase>(
    "ListDeletedEntriesUseCase"
);

export namespace ListDeletedEntriesUseCase {
    export type Interface = IListDeletedEntriesUseCase;
    export type Params = IListDeletedEntriesParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListDeletedEntriesResult, UseCaseError>>;
}
