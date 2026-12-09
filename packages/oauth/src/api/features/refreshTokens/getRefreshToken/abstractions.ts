import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { RefreshToken } from "~/api/domain/RefreshToken.js";

export interface IGetRefreshTokenRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = IGetRefreshTokenRepositoryErrors[keyof IGetRefreshTokenRepositoryErrors];

/**
 * Reads and writes the refresh tokens of the tenant scope it is resolved from.
 * `GetRefreshTokenUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IGetRefreshTokenRepository {
    execute(tokenHash: string): Promise<Result<RefreshToken | null, RepositoryError>>;
}

export const GetRefreshTokenRepository = createAbstraction<IGetRefreshTokenRepository>(
    "OAuth/GetRefreshTokenRepository"
);

export namespace GetRefreshTokenRepository {
    export type Interface = IGetRefreshTokenRepository;
    export type Error = RepositoryError;
}

export interface IGetRefreshTokenUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = IGetRefreshTokenUseCaseErrors[keyof IGetRefreshTokenUseCaseErrors];

/**
 * A refresh token by the hash of the token. An expired token reads as `null`. A rotated token stays
 * until it expires, so presenting it again can be told apart from a token that never existed. OAuth
 * records live in the root tenant, whichever tenant's scope this is used from.
 */
export interface IGetRefreshTokenUseCase {
    execute(tokenHash: string): Promise<Result<RefreshToken | null, UseCaseError>>;
}

export const GetRefreshTokenUseCase = createAbstraction<IGetRefreshTokenUseCase>(
    "OAuth/GetRefreshTokenUseCase"
);

export namespace GetRefreshTokenUseCase {
    export type Interface = IGetRefreshTokenUseCase;
    export type Error = UseCaseError;
}
