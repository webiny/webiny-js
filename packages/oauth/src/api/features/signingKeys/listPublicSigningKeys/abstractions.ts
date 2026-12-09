import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { PublicSigningJwk } from "~/api/domain/types.js";

export interface IListPublicSigningKeysRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IListPublicSigningKeysRepositoryErrors[keyof IListPublicSigningKeysRepositoryErrors];

/**
 * Reads and writes the signing keys of the tenant scope it is resolved from.
 * `ListPublicSigningKeysUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IListPublicSigningKeysRepository {
    execute(): Promise<Result<PublicSigningJwk[], RepositoryError>>;
}

export const ListPublicSigningKeysRepository = createAbstraction<IListPublicSigningKeysRepository>(
    "OAuth/ListPublicSigningKeysRepository"
);

export namespace ListPublicSigningKeysRepository {
    export type Interface = IListPublicSigningKeysRepository;
    export type Error = RepositoryError;
}

export interface IListPublicSigningKeysUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = IListPublicSigningKeysUseCaseErrors[keyof IListPublicSigningKeysUseCaseErrors];

/**
 * The public halves of the stored signing keys, oldest first. Decrypts nothing. OAuth records live
 * in the root tenant, whichever tenant's scope this is used from.
 */
export interface IListPublicSigningKeysUseCase {
    execute(): Promise<Result<PublicSigningJwk[], UseCaseError>>;
}

export const ListPublicSigningKeysUseCase = createAbstraction<IListPublicSigningKeysUseCase>(
    "OAuth/ListPublicSigningKeysUseCase"
);

export namespace ListPublicSigningKeysUseCase {
    export type Interface = IListPublicSigningKeysUseCase;
    export type Error = UseCaseError;
}
