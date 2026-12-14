import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { RefreshToken } from "~/api/domain/RefreshToken.js";

export interface ICreateRefreshTokenRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    ICreateRefreshTokenRepositoryErrors[keyof ICreateRefreshTokenRepositoryErrors];

/**
 * Reads and writes the refresh tokens of the tenant scope it is resolved from.
 * `CreateRefreshTokenUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface ICreateRefreshTokenRepository {
    execute(token: RefreshToken): Promise<Result<void, RepositoryError>>;
}

export const CreateRefreshTokenRepository = createAbstraction<ICreateRefreshTokenRepository>(
    "OAuth/CreateRefreshTokenRepository"
);

export namespace CreateRefreshTokenRepository {
    export type Interface = ICreateRefreshTokenRepository;
    export type Error = RepositoryError;
}

export interface ICreateRefreshTokenUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = ICreateRefreshTokenUseCaseErrors[keyof ICreateRefreshTokenUseCaseErrors];

/**
 * Stores a new refresh token, under the hash of the token. OAuth records live in the root tenant,
 * whichever tenant's scope this is used from.
 */
export interface ICreateRefreshTokenUseCase {
    execute(token: RefreshToken): Promise<Result<void, UseCaseError>>;
}

export const CreateRefreshTokenUseCase = createAbstraction<ICreateRefreshTokenUseCase>(
    "OAuth/CreateRefreshTokenUseCase"
);

export namespace CreateRefreshTokenUseCase {
    export type Interface = ICreateRefreshTokenUseCase;
    export type Error = UseCaseError;
}
