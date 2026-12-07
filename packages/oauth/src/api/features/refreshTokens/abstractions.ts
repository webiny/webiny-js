import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { RefreshToken } from "~/api/domain/types.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface IRefreshTokenRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = IRefreshTokenRepositoryErrors[keyof IRefreshTokenRepositoryErrors];

/**
 * Refresh tokens, by the hash of the token. An expired token reads as `null`. A rotated token stays
 * until it expires, so presenting it again can be told apart from a token that never existed.
 */
export interface IRefreshTokenRepository {
    create(token: RefreshToken): Promise<Result<void, RepositoryError>>;
    get(tokenHash: string): Promise<Result<RefreshToken | null, RepositoryError>>;
    markRotated(tokenHash: string, rotatedAt: number): Promise<Result<void, RepositoryError>>;
    // Every refresh token of a grant, rotated or not, for when the grant goes.
    deleteByGrant(grantId: string): Promise<Result<void, RepositoryError>>;
}

export const RefreshTokenRepository = createAbstraction<IRefreshTokenRepository>(
    "OAuth/RefreshTokenRepository"
);

export namespace RefreshTokenRepository {
    export type Interface = IRefreshTokenRepository;
    export type Error = RepositoryError;
}
