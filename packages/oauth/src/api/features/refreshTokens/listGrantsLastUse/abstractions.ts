import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { GrantLastUses } from "~/api/domain/GrantLastUses.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface IListGrantsLastUseRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = IListGrantsLastUseRepositoryErrors[keyof IListGrantsLastUseRepositoryErrors];

/**
 * Reads the refresh tokens of the tenant scope it is resolved from. `ListGrantsLastUseUseCase`
 * resolves it from root's, where every OAuth record lives.
 */
export interface IListGrantsLastUseRepository {
    execute(grantIds: string[]): Promise<Result<GrantLastUses, RepositoryError>>;
}

export const ListGrantsLastUseRepository = createAbstraction<IListGrantsLastUseRepository>(
    "OAuth/ListGrantsLastUseRepository"
);

export namespace ListGrantsLastUseRepository {
    export type Interface = IListGrantsLastUseRepository;
    export type Error = RepositoryError;
}

export interface IListGrantsLastUseUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = IListGrantsLastUseUseCaseErrors[keyof IListGrantsLastUseUseCaseErrors];

/**
 * When each grant was last used, read from its active refresh token. Token requests never write the
 * grant, so a revocation can't be undone by one running at the same moment. OAuth records live in
 * the root tenant, whichever tenant's scope this is used from.
 */
export interface IListGrantsLastUseUseCase {
    execute(grantIds: string[]): Promise<Result<GrantLastUses, UseCaseError>>;
}

export const ListGrantsLastUseUseCase = createAbstraction<IListGrantsLastUseUseCase>(
    "OAuth/ListGrantsLastUseUseCase"
);

export namespace ListGrantsLastUseUseCase {
    export type Interface = IListGrantsLastUseUseCase;
    export type Error = UseCaseError;
}
