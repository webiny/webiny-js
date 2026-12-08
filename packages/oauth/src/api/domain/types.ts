/*
 * The OAuth records. Every timestamp is milliseconds since the epoch. Each record that expires has
 * `expiresAt`; a record read after it is treated as if it didn't exist.
 *
 * Every record lives in the root tenant's CMS. A grant's `tenants` are the tenants it was given
 * for, not the tenant it is stored in.
 */

/** The identity a grant was given to, as it was when the user approved. Never its permissions. */
export interface OAuthIdentitySnapshot {
    id: string;
    type: string;
    displayName: string;
    email?: string | null;
}

/** How a client authenticates at the token endpoint (RFC 7591 §2). `none`: a public client. */
export type ClientAuthMethod = "none" | "client_secret_post" | "client_secret_basic";

/**
 * How Webiny knows a client: it registered itself (`dynamic`, RFC 7591), or its `client_id` is the
 * `https` URL of its metadata document (`metadataDocument`, Client ID Metadata Documents).
 */
export type ClientRegistration = "dynamic" | "metadataDocument";

/** A client as stored (registered ones) or as read from its metadata document. */
export interface OAuthClientDto {
    id: string;
    // Shown on the consent screen: "<name> will be able to do everything you can do in <tenant>".
    name: string;
    registration: ClientRegistration;
    redirectUris: string[];
    grantTypes: string[];
    tokenEndpointAuthMethod: ClientAuthMethod;
    // The SHA-256 of the client secret; `null` for a public client. The secret itself is never stored.
    secretHash: string | null;
    logoUri: string | null;
    clientUri: string | null;
    createdAt: number;
    /*
     * When (ms) a client that registered itself lapses unless a user approves it first; `null` once
     * one has, and for a client named by its metadata document, which is never stored.
     */
    expiresAt: number | null;
}

type OptionalStoredClientField =
    | "redirectUris"
    | "grantTypes"
    | "secretHash"
    | "logoUri"
    | "clientUri"
    | "expiresAt";

/** A client as storage may hold it: a field it has no value for may be missing. */
export type StoredOAuthClientDto = Omit<OAuthClientDto, OptionalStoredClientField> &
    Partial<Pick<OAuthClientDto, OptionalStoredClientField>>;

/** An `/oauth/authorize` request as stored, waiting for the user to approve or deny it in Admin. */
export interface AuthorizationRequestDto {
    id: string;
    clientId: string;
    redirectUri: string;
    state: string;
    codeChallenge: string;
    codeChallengeMethod: "S256";
    scope: string;
    // The resource (RFC 8707) the token will be for, its audience. `null` for the API itself, whose
    // audience is the issuer a token is signed by (also every request stored before resources).
    resource: string | null;
    // The issuer the client discovered, sent back as `iss` with the code (RFC 9207).
    issuer: string;
    createdAt: number;
    expiresAt: number;
}

/** An authorization request as storage may hold it: one stored before resources has no `resource`. */
export type StoredAuthorizationRequestDto = Omit<AuthorizationRequestDto, "resource"> &
    Partial<Pick<AuthorizationRequestDto, "resource">>;

/** An authorization code, stored under the hash of the code. Redeemable once. */
export interface AuthorizationCodeDto {
    codeHash: string;
    grantId: string;
    clientId: string;
    redirectUri: string;
    codeChallenge: string;
    codeChallengeMethod: "S256";
    createdAt: number;
    expiresAt: number;
    // Set when the code is redeemed. A code presented again after that revokes its grant.
    usedAt: number | null;
    // Which token request redeemed it: of two requests that overlap, the one whose id is stored won.
    redemptionId: string | null;
}

/**
 * An authorization code as storage may hold it: one stored before redemptions were recorded has no
 * `redemptionId`, and a field with no value may be missing.
 */
export type StoredAuthorizationCodeDto = Omit<AuthorizationCodeDto, "usedAt" | "redemptionId"> &
    Partial<Pick<AuthorizationCodeDto, "usedAt" | "redemptionId">>;

/** One token request's redemption of an authorization code. */
export interface AuthorizationCodeRedemption {
    id: string;
    at: number;
}

export type GrantStatus = "active" | "revoked";

/**
 * A grant as stored: what a user approved, one client acting as them in the tenants they ticked,
 * until `expiresAt`.
 */
export interface GrantDto {
    id: string;
    // At least one, in the order the user ticked them. A token is accepted in each, and no other.
    tenants: string[];
    clientId: string;
    clientName: string;
    identity: OAuthIdentitySnapshot;
    scope: string;
    // The resource (RFC 8707) every token of the grant is for, its `aud`. `null` for the API itself,
    // as on an authorization request.
    resource: string | null;
    // The host the client sent the user back to after consent. `null` for a device login.
    redirectHost: string | null;
    status: GrantStatus;
    createdAt: number;
    // Absolute. Refreshing never moves it.
    expiresAt: number;
    lastUsedAt: number | null;
    revokedAt: number | null;
}

/**
 * A grant as storage may hold it: one stored before resources has no `resource`, one stored before
 * tenant lists has no `tenants` (and covers no tenant), and a field with no value may be missing.
 */
export type StoredGrantDto = Omit<
    GrantDto,
    "tenants" | "resource" | "redirectHost" | "lastUsedAt" | "revokedAt"
> &
    Partial<Pick<GrantDto, "tenants" | "resource" | "redirectHost" | "lastUsedAt" | "revokedAt">>;

/**
 * Why a tenant was taken off a grant, leaving it in its other tenants: an admin of that tenant
 * revoked it there, the user's record there was deleted, or the tenant itself was disabled or
 * deleted.
 */
export type GrantTenantRemovalReason = "admin" | "userDeleted" | "tenantDisabled" | "tenantDeleted";

/**
 * Why a grant ended: its client gave it up (RFC 7009), its user or an admin revoked it, one of its
 * codes or refresh tokens was used twice, its last tenant was removed, or the revalidator refused
 * it on refresh.
 */
export type GrantRevocationReason =
    | "client"
    | "user"
    | "authorizationCodeReuse"
    | "refreshTokenReuse"
    | "revalidation"
    | GrantTenantRemovalReason;

export type RefreshTokenStatus = "active" | "rotated";

/** A refresh token, stored under the hash of the token. */
export interface RefreshTokenDto {
    tokenHash: string;
    grantId: string;
    clientId: string;
    // `rotated` once it has been exchanged. A rotated token presented again revokes its grant.
    status: RefreshTokenStatus;
    createdAt: number;
    expiresAt: number;
    rotatedAt: number | null;
    // Which exchange rotated it: of two exchanges that overlap, the one whose id is stored won.
    rotationId: string | null;
}

/** A refresh token as storage may hold it: one stored before rotation was recorded has neither. */
export type StoredRefreshTokenDto = Omit<RefreshTokenDto, "rotatedAt" | "rotationId"> &
    Partial<Pick<RefreshTokenDto, "rotatedAt" | "rotationId">>;

/** One exchange's claim on a refresh token: a random id, and when it was made. */
export interface RefreshTokenRotation {
    id: string;
    at: number;
}

export type DeviceAuthorizationStatus = "pending" | "approved" | "denied";

/** A device login (RFC 8628), stored under the hash of the device code. */
export interface DeviceAuthorizationDto {
    deviceCodeHash: string;
    // Normalized: upper case, no separator.
    userCode: string;
    clientId: string;
    scope: string;
    // As on an authorization request.
    resource: string | null;
    status: DeviceAuthorizationStatus;
    // Set once approved. The grant says which tenants it covers.
    grantId: string | null;
    interval: number;
    lastPolledAt: number | null;
    createdAt: number;
    expiresAt: number;
}

type OptionalStoredDeviceAuthorizationField = "resource" | "grantId" | "lastPolledAt";

/**
 * A device login as storage may hold it: one stored before resources has no `resource`, and a
 * field with no value may be missing.
 */
export type StoredDeviceAuthorizationDto = Omit<
    DeviceAuthorizationDto,
    OptionalStoredDeviceAuthorizationField
> &
    Partial<Pick<DeviceAuthorizationDto, OptionalStoredDeviceAuthorizationField>>;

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

/** A tenant as the consent screens and Connected apps name it. */
export interface OAuthTenantDto {
    id: string;
    name: string;
}

/**
 * A grant as Admin's Connected apps pages show it: the app, who approved it, the tenants it still
 * covers (ones disabled or deleted since are left out), and its dates as ISO strings.
 */
export interface ConnectionDto {
    id: string;
    clientId: string;
    clientName: string;
    // The host the app sends the user back to, `null` for a device login.
    redirectHost: string | null;
    user: {
        id: string;
        displayName: string;
        email: string | null;
    };
    tenants: OAuthTenantDto[];
    createdAt: string;
    lastUsedAt: string | null;
    expiresAt: string;
}

/** An address an app connects to with a Webiny login, such as the MCP endpoint. */
export interface ConnectionEndpointDto {
    name: string;
    url: string;
}
