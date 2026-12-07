// The private CMS models every OAuth record is stored in, all in the root tenant.
export const AUTHORIZATION_REQUEST_MODEL_ID = "wbyOAuthAuthorizationRequest";
export const AUTHORIZATION_CODE_MODEL_ID = "wbyOAuthAuthorizationCode";
export const GRANT_MODEL_ID = "wbyOAuthGrant";
export const REFRESH_TOKEN_MODEL_ID = "wbyOAuthRefreshToken";
export const DEVICE_AUTHORIZATION_MODEL_ID = "wbyOAuthDeviceAuthorization";
export const SIGNING_KEY_MODEL_ID = "wbyOAuthSigningKey";

/*
 * The one scope Webiny advertises. A token carries the user's full access, so the scope means
 * nothing on its own; it is there because clients expect `scopes_supported` to list something.
 */
export const OAUTH_SCOPE = "webiny";

// The first-party CLI. A public client: it has no secret, so every code it redeems needs PKCE.
export const WEBINYCTL_CLIENT_ID = "webinyctl";
export const WEBINYCTL_CLIENT_NAME = "webinyctl";

export const AUTHORIZATION_CODE_GRANT = "authorization_code";
export const REFRESH_TOKEN_GRANT = "refresh_token";
export const DEVICE_CODE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";

// The algorithm Webiny signs its access tokens with.
export const SIGNING_ALGORITHM = "ES256";

// Where a project sets the lifetimes: `<Api.BuildParam paramName="OAuth" value={{ ... }} />`.
export const OAUTH_BUILD_PARAM = "OAuth";

// A signing key the deployment provides itself, instead of the one generated on first use.
export const SIGNING_KEY_ENV_VAR = "WEBINY_OAUTH_SIGNING_KEY";

/*
 * How long, in seconds, the signing keys may be reused once read: the JWKS `max-age` and the
 * process's own cache of the stored keys. Short, so a key added by rotation is picked up quickly.
 */
export const SIGNING_KEYS_MAX_AGE = 300;

const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

export const DEFAULT_LIFETIMES = {
    // Absolute: refreshing never extends a grant past this, the user signs in through Admin again.
    grant: 7 * DAY,
    accessToken: 30 * MINUTE,
    authorizationRequest: 10 * MINUTE,
    authorizationCode: 60,
    deviceAuthorization: 10 * MINUTE
} as const;

// How often a device may poll the token endpoint, in seconds (RFC 8628 `interval`).
export const DEFAULT_DEVICE_POLL_INTERVAL = 5;
