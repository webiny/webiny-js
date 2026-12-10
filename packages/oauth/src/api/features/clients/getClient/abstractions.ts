import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { OAuthClient } from "~/api/domain/OAuthClient.js";
import type { OAuthUnknownClientError } from "~/api/domain/errors.js";

export interface IGetClientRepositoryErrors {
    persistence: OAuthPersistenceError;
    notFound: OAuthUnknownClientError;
}

type RepositoryError = IGetClientRepositoryErrors[keyof IGetClientRepositoryErrors];

/**
 * Reads and writes the registered clients of the tenant scope it is resolved from.
 * `GetClientUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IGetClientRepository {
    execute(id: string): Promise<Result<OAuthClient, RepositoryError>>;
}

export const GetClientRepository = createAbstraction<IGetClientRepository>(
    "OAuth/GetClientRepository"
);

export namespace GetClientRepository {
    export type Interface = IGetClientRepository;
    export type Error = RepositoryError;
}

export interface IGetClientUseCaseErrors {
    persistence: OAuthPersistenceError;
    notFound: OAuthUnknownClientError;
}

type UseCaseError = IGetClientUseCaseErrors[keyof IGetClientUseCaseErrors];

/**
 * A registered client by id. A client whose registration lapsed before a user approved it is
 * unknown, as if it never registered. OAuth records live in the root tenant, whichever tenant's
 * scope this is used from.
 */
export interface IGetClientUseCase {
    execute(id: string): Promise<Result<OAuthClient, UseCaseError>>;
}

export const GetClientUseCase = createAbstraction<IGetClientUseCase>("OAuth/GetClientUseCase");

export namespace GetClientUseCase {
    export type Interface = IGetClientUseCase;
    export type Error = UseCaseError;
}
