import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { RefreshTokenRotation } from "~/api/domain/types.js";

export interface IReleaseRefreshTokenRotationRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IReleaseRefreshTokenRotationRepositoryErrors[keyof IReleaseRefreshTokenRotationRepositoryErrors];

/**
 * Reads and writes the refresh tokens of the tenant scope it is resolved from.
 * `ReleaseRefreshTokenRotationUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IReleaseRefreshTokenRotationRepository {
    execute(
        tokenHash: string,
        rotation: RefreshTokenRotation
    ): Promise<Result<void, RepositoryError>>;
}

export const ReleaseRefreshTokenRotationRepository =
    createAbstraction<IReleaseRefreshTokenRotationRepository>(
        "OAuth/ReleaseRefreshTokenRotationRepository"
    );

export namespace ReleaseRefreshTokenRotationRepository {
    export type Interface = IReleaseRefreshTokenRotationRepository;
    export type Error = RepositoryError;
}

export interface IReleaseRefreshTokenRotationUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    IReleaseRefreshTokenRotationUseCaseErrors[keyof IReleaseRefreshTokenRotationUseCaseErrors];

/**
 * Makes a refresh token active again when its exchange failed after claiming it, if it still holds
 * that claim. OAuth records live in the root tenant, whichever tenant's scope this is used from.
 */
export interface IReleaseRefreshTokenRotationUseCase {
    execute(tokenHash: string, rotation: RefreshTokenRotation): Promise<Result<void, UseCaseError>>;
}

export const ReleaseRefreshTokenRotationUseCase =
    createAbstraction<IReleaseRefreshTokenRotationUseCase>(
        "OAuth/ReleaseRefreshTokenRotationUseCase"
    );

export namespace ReleaseRefreshTokenRotationUseCase {
    export type Interface = IReleaseRefreshTokenRotationUseCase;
    export type Error = UseCaseError;
}
