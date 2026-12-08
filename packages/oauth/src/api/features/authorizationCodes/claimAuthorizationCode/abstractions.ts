import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationCodeRedemption } from "~/api/domain/types.js";

export interface IClaimAuthorizationCodeRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IClaimAuthorizationCodeRepositoryErrors[keyof IClaimAuthorizationCodeRepositoryErrors];

/**
 * Reads and writes the authorization codes of the tenant scope it is resolved from.
 * `ClaimAuthorizationCodeUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IClaimAuthorizationCodeRepository {
    execute(
        codeHash: string,
        redemption: AuthorizationCodeRedemption
    ): Promise<Result<boolean, RepositoryError>>;
}

export const ClaimAuthorizationCodeRepository =
    createAbstraction<IClaimAuthorizationCodeRepository>("OAuth/ClaimAuthorizationCodeRepository");

export namespace ClaimAuthorizationCodeRepository {
    export type Interface = IClaimAuthorizationCodeRepository;
    export type Error = RepositoryError;
}

export interface IClaimAuthorizationCodeUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    IClaimAuthorizationCodeUseCaseErrors[keyof IClaimAuthorizationCodeUseCaseErrors];

/**
 * Marks an unused authorization code redeemed by one token request, and says whether this request
 * is the one that redeemed it. The storage has no compare-and-set, so the code is read before the
 * write and read back after it: of two requests that overlap, only the one whose redemption is
 * stored wins. OAuth records live in the root tenant, whichever tenant's scope this is used from.
 */
export interface IClaimAuthorizationCodeUseCase {
    execute(
        codeHash: string,
        redemption: AuthorizationCodeRedemption
    ): Promise<Result<boolean, UseCaseError>>;
}

export const ClaimAuthorizationCodeUseCase = createAbstraction<IClaimAuthorizationCodeUseCase>(
    "OAuth/ClaimAuthorizationCodeUseCase"
);

export namespace ClaimAuthorizationCodeUseCase {
    export type Interface = IClaimAuthorizationCodeUseCase;
    export type Error = UseCaseError;
}
