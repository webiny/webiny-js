import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { SigningKey } from "~/api/domain/SigningKey.js";

export interface IListSigningKeysRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = IListSigningKeysRepositoryErrors[keyof IListSigningKeysRepositoryErrors];

/**
 * Reads and writes the signing keys of the tenant scope it is resolved from.
 * `ListSigningKeysUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IListSigningKeysRepository {
    execute(): Promise<Result<SigningKey[], RepositoryError>>;
}

export const ListSigningKeysRepository = createAbstraction<IListSigningKeysRepository>(
    "OAuth/ListSigningKeysRepository"
);

export namespace ListSigningKeysRepository {
    export type Interface = IListSigningKeysRepository;
    export type Error = RepositoryError;
}

export interface IListSigningKeysUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = IListSigningKeysUseCaseErrors[keyof IListSigningKeysUseCaseErrors];

/**
 * The stored signing keys, oldest first. The private key is stored encrypted with the deployment's
 * encryption key and decrypted here; nothing else ever sees the stored form. OAuth records live in
 * the root tenant, whichever tenant's scope this is used from.
 */
export interface IListSigningKeysUseCase {
    execute(): Promise<Result<SigningKey[], UseCaseError>>;
}

export const ListSigningKeysUseCase = createAbstraction<IListSigningKeysUseCase>(
    "OAuth/ListSigningKeysUseCase"
);

export namespace ListSigningKeysUseCase {
    export type Interface = IListSigningKeysUseCase;
    export type Error = UseCaseError;
}
