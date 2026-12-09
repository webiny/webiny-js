import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";

export interface ICreateClientRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = ICreateClientRepositoryErrors[keyof ICreateClientRepositoryErrors];

/**
 * Reads and writes the registered clients of the tenant scope it is resolved from.
 * `CreateClientUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface ICreateClientRepository {
    execute(client: OAuthClient): Promise<Result<void, RepositoryError>>;
}

export const CreateClientRepository = createAbstraction<ICreateClientRepository>(
    "OAuth/CreateClientRepository"
);

export namespace CreateClientRepository {
    export type Interface = ICreateClientRepository;
    export type Error = RepositoryError;
}

export interface ICreateClientUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = ICreateClientUseCaseErrors[keyof ICreateClientUseCaseErrors];

/**
 * Stores a client that registered itself (RFC 7591). Until a user approves it, storage deletes it
 * when its registration lapses. OAuth records live in the root tenant, whichever tenant's scope
 * this is used from.
 */
export interface ICreateClientUseCase {
    execute(client: OAuthClient): Promise<Result<void, UseCaseError>>;
}

export const CreateClientUseCase = createAbstraction<ICreateClientUseCase>(
    "OAuth/CreateClientUseCase"
);

export namespace CreateClientUseCase {
    export type Interface = ICreateClientUseCase;
    export type Error = UseCaseError;
}
