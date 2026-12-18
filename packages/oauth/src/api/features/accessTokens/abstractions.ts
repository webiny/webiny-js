import type { KeyObject } from "node:crypto";
import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { AccessTokenClaims } from "~/api/domain/AccessToken.js";
import type { InvalidAccessTokenError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";
import type { PublicSigningJwk } from "~/api/domain/types.js";
import type { SigningKeys } from "~/api/features/signingKeys/abstractions.js";

export interface IssuedAccessToken {
    token: string;
    // Seconds since the epoch.
    expiresAt: number;
}

export interface IIssueAccessTokenParams {
    grant: Grant;
    issuer: string;
    // Milliseconds since the epoch.
    now: number;
}

export interface IVerifyAccessTokenOptions {
    // For revocation: an expired token still names the grant to revoke.
    ignoreExpiration?: boolean;
}

/**
 * Signs and verifies Webiny's access tokens with the keys in `SigningKeys`. A token never outlives
 * its grant: its `exp` is the access token lifetime or the grant's expiry, whichever comes first.
 * Verifying checks the signature, `typ`, algorithm and expiry; the caller checks the issuer and
 * loads the grant.
 */
export interface IAccessTokens {
    issue(params: IIssueAccessTokenParams): Promise<Result<IssuedAccessToken, SigningKeys.Error>>;
    verify(
        token: string,
        options?: IVerifyAccessTokenOptions
    ): Promise<Result<AccessTokenClaims, InvalidAccessTokenError | SigningKeys.Error>>;
}

export const AccessTokens = createAbstraction<IAccessTokens>("OAuth/AccessTokens");

export namespace AccessTokens {
    export type Interface = IAccessTokens;
    export type Issued = IssuedAccessToken;
    export type Claims = AccessTokenClaims;
}

/**
 * The public keys access tokens are verified with, as `KeyObject`s, for the life of the process. A
 * key never changes under its `kid`, so an entry never goes stale; the set of keys does, and that
 * is `SigningKeysCache`'s concern.
 */
export interface IPublicKeyCache {
    get(jwk: PublicSigningJwk): KeyObject;
}

export const PublicKeyCache = createAbstraction<IPublicKeyCache>("OAuth/PublicKeyCache");

export namespace PublicKeyCache {
    export type Interface = IPublicKeyCache;
}
