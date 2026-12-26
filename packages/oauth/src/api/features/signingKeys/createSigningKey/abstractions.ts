import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { SigningKey } from "~/api/domain/SigningKey.js";

export interface ICreateSigningKeyRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = ICreateSigningKeyRepositoryErrors[keyof ICreateSigningKeyRepositoryErrors];

/**
 * Reads and writes the signing keys of the tenant scope it is resolved from.
 * `CreateSigningKeyUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface ICreateSigningKeyRepository {
    execute(key: SigningKey): Promise<Result<void, RepositoryError>>;
}

export const CreateSigningKeyRepository = createAbstraction<ICreateSigningKeyRepository>(
    "OAuth/CreateSigningKeyRepository"
);

export namespace CreateSigningKeyRepository {
    export type Interface = ICreateSigningKeyRepository;
    export type Error = RepositoryError;
}

export interface ICreateSigningKeyUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = ICreateSigningKeyUseCaseErrors[keyof ICreateSigningKeyUseCaseErrors];

/**
 * Stores a new signing key, its private key encrypted with the deployment's encryption key. OAuth
 * records live in the root tenant, whichever tenant's scope this is used from.
 */
export interface ICreateSigningKeyUseCase {
    execute(key: SigningKey): Promise<Result<void, UseCaseError>>;
}

export const CreateSigningKeyUseCase = createAbstraction<ICreateSigningKeyUseCase>(
    "OAuth/CreateSigningKeyUseCase"
);

export namespace CreateSigningKeyUseCase {
    export type Interface = ICreateSigningKeyUseCase;
    export type Error = UseCaseError;
}
