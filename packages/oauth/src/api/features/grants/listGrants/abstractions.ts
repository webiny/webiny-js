import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";

export interface GrantListFilter {
    // Grants covering this tenant, among others or alone.
    tenant?: string;
    identityId?: string;
    // Expired grants are left out unless asked for, e.g. to delete them.
    includeExpired?: boolean;
}

export interface IListGrantsRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = IListGrantsRepositoryErrors[keyof IListGrantsRepositoryErrors];

/**
 * Reads and writes the grants of the tenant scope it is resolved from. `ListGrantsUseCase` resolves
 * it from root's, where every OAuth record lives.
 */
export interface IListGrantsRepository {
    execute(filter: GrantListFilter): Promise<Result<Grant[], RepositoryError>>;
}

export const ListGrantsRepository = createAbstraction<IListGrantsRepository>(
    "OAuth/ListGrantsRepository"
);

export namespace ListGrantsRepository {
    export type Interface = IListGrantsRepository;
    export type Error = RepositoryError;
}

export interface IListGrantsUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = IListGrantsUseCaseErrors[keyof IListGrantsUseCaseErrors];

/**
 * Grants by a tenant they cover and by the identity that approved them. OAuth records live in the
 * root tenant, whichever tenant's scope this is used from.
 */
export interface IListGrantsUseCase {
    execute(filter: GrantListFilter): Promise<Result<Grant[], UseCaseError>>;
}

export const ListGrantsUseCase = createAbstraction<IListGrantsUseCase>("OAuth/ListGrantsUseCase");

export namespace ListGrantsUseCase {
    export type Interface = IListGrantsUseCase;
    export type Error = UseCaseError;
    export type Filter = GrantListFilter;
}
