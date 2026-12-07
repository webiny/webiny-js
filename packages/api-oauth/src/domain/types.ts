/*
 * The OAuth records. Every timestamp is milliseconds since the epoch. Each record that expires has
 * `expiresAt`; a record read after it is treated as if it didn't exist.
 *
 * Every record lives in the root tenant's CMS. `tenant` is the tenant the record is about (the
 * one a grant was given for), not the tenant it is stored in.
 */

/** The identity a grant was given to, as it was when the user approved. Never its permissions. */
export interface OAuthIdentitySnapshot {
    id: string;
    type: string;
    displayName: string;
    email?: string | null;
}

/** An `/oauth/authorize` request waiting for the user to approve or deny it in Admin. */
export interface AuthorizationRequest {
    id: string;
    clientId: string;
    redirectUri: string;
    state: string;
    codeChallenge: string;
    codeChallengeMethod: "S256";
    scope: string;
    // The issuer the client discovered, sent back as `iss` with the code (RFC 9207).
    issuer: string;
    createdAt: number;
    expiresAt: number;
}

/** An authorization code, stored under the hash of the code. Redeemable once. */
export interface AuthorizationCode {
    codeHash: string;
    grantId: string;
    tenant: string;
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
    codeChallengeMethod: "S256";
    createdAt: number;
    expiresAt: number;
    // Set when the code is redeemed. A code presented again after that revokes its grant.
    usedAt: number | null;
}

export type GrantStatus = "active" | "revoked";

/** A grant as stored: what a user approved, one client acting as them in one tenant, until `expiresAt`. */
export interface GrantDto {
    id: string;
    tenant: string;
    clientId: string;
    clientName: string;
    identity: OAuthIdentitySnapshot;
    scope: string;
    status: GrantStatus;
    createdAt: number;
    // Absolute. Refreshing never moves it.
    expiresAt: number;
    lastUsedAt: number | null;
    revokedAt: number | null;
}

export type RefreshTokenStatus = "active" | "rotated";

/** A refresh token, stored under the hash of the token. */
export interface RefreshToken {
    tokenHash: string;
    grantId: string;
    tenant: string;
    clientId: string;
    // `rotated` once it has been exchanged. A rotated token presented again revokes its grant.
    status: RefreshTokenStatus;
    createdAt: number;
    expiresAt: number;
    rotatedAt: number | null;
}

export type DeviceAuthorizationStatus = "pending" | "approved" | "denied";

/** A device login (RFC 8628), stored under the hash of the device code. */
export interface DeviceAuthorization {
    deviceCodeHash: string;
    // Normalized: upper case, no separator.
    userCode: string;
    clientId: string;
    scope: string;
    status: DeviceAuthorizationStatus;
    // Set once approved.
    grantId: string | null;
    tenant: string | null;
    interval: number;
    lastPolledAt: number | null;
    createdAt: number;
    expiresAt: number;
}

/** A public signing key, as published in the JWKS. */
export interface PublicSigningJwk {
    kty: "EC";
    crv: "P-256";
    x: string;
    y: string;
    kid: string;
    alg: "ES256";
    use: "sig";
}

/** A private signing key, as stored (encrypted) and used to sign tokens. */
export interface PrivateSigningJwk {
    kty: "EC";
    crv: "P-256";
    x: string;
    y: string;
    d: string;
}

/** A signing key pair. */
export interface SigningKey {
    kid: string;
    publicJwk: PublicSigningJwk;
    privateJwk: PrivateSigningJwk;
    createdAt: number;
}
