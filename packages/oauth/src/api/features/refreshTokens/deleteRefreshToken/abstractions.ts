import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface IDeleteRefreshTokenRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IDeleteRefreshTokenRepositoryErrors[keyof IDeleteRefreshTokenRepositoryErrors];

/**
 * Reads and writes the refresh tokens of the tenant scope it is resolved from.
 * `DeleteRefreshTokenUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IDeleteRefreshTokenRepository {
    execute(tokenHash: string): Promise<Result<void, RepositoryError>>;
}

export const DeleteRefreshTokenRepository = createAbstraction<IDeleteRefreshTokenRepository>(
    "OAuth/DeleteRefreshTokenRepository"
);

export namespace DeleteRefreshTokenRepository {
    export type Interface = IDeleteRefreshTokenRepository;
    export type Error = RepositoryError;
}

export interface IDeleteRefreshTokenUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = IDeleteRefreshTokenUseCaseErrors[keyof IDeleteRefreshTokenUseCaseErrors];

/**
 * Deletes one refresh token. One that is already gone is not an error. OAuth records live in the
 * root tenant, whichever tenant's scope this is used from.
 */
export interface IDeleteRefreshTokenUseCase {
    execute(tokenHash: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteRefreshTokenUseCase = createAbstraction<IDeleteRefreshTokenUseCase>(
    "OAuth/DeleteRefreshTokenUseCase"
);

export namespace DeleteRefreshTokenUseCase {
    export type Interface = IDeleteRefreshTokenUseCase;
    export type Error = UseCaseError;
}
