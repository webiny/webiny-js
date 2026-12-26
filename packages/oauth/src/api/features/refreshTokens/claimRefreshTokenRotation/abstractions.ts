import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { RefreshTokenRotation } from "~/api/domain/types.js";

export interface IClaimRefreshTokenRotationRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IClaimRefreshTokenRotationRepositoryErrors[keyof IClaimRefreshTokenRotationRepositoryErrors];

/**
 * Reads and writes the refresh tokens of the tenant scope it is resolved from.
 * `ClaimRefreshTokenRotationUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IClaimRefreshTokenRotationRepository {
    execute(
        tokenHash: string,
        rotation: RefreshTokenRotation
    ): Promise<Result<boolean, RepositoryError>>;
}

export const ClaimRefreshTokenRotationRepository =
    createAbstraction<IClaimRefreshTokenRotationRepository>(
        "OAuth/ClaimRefreshTokenRotationRepository"
    );

export namespace ClaimRefreshTokenRotationRepository {
    export type Interface = IClaimRefreshTokenRotationRepository;
    export type Error = RepositoryError;
}

export interface IClaimRefreshTokenRotationUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    IClaimRefreshTokenRotationUseCaseErrors[keyof IClaimRefreshTokenRotationUseCaseErrors];

/**
 * Retires an active refresh token for one exchange, and says whether this exchange is the one that
 * retired it. The storage has no compare-and-set, so the token is read before the write and read
 * back after it: of two exchanges that overlap, only the one whose rotation is stored wins. OAuth
 * records live in the root tenant, whichever tenant's scope this is used from.
 */
export interface IClaimRefreshTokenRotationUseCase {
    execute(
        tokenHash: string,
        rotation: RefreshTokenRotation
    ): Promise<Result<boolean, UseCaseError>>;
}

export const ClaimRefreshTokenRotationUseCase =
    createAbstraction<IClaimRefreshTokenRotationUseCase>("OAuth/ClaimRefreshTokenRotationUseCase");

export namespace ClaimRefreshTokenRotationUseCase {
    export type Interface = IClaimRefreshTokenRotationUseCase;
    export type Error = UseCaseError;
}
