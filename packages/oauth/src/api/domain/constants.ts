// The private CMS models every OAuth record is stored in, all in the root tenant.
export const AUTHORIZATION_REQUEST_MODEL_ID = "wbyOAuthAuthorizationRequest";
export const AUTHORIZATION_CODE_MODEL_ID = "wbyOAuthAuthorizationCode";
export const GRANT_MODEL_ID = "wbyOAuthGrant";
export const REFRESH_TOKEN_MODEL_ID = "wbyOAuthRefreshToken";
export const DEVICE_AUTHORIZATION_MODEL_ID = "wbyOAuthDeviceAuthorization";
export const SIGNING_KEY_MODEL_ID = "wbyOAuthSigningKey";
export const CLIENT_MODEL_ID = "wbyOAuthClient";

export const AUTHORIZATION_CODE_GRANT = "authorization_code";
export const REFRESH_TOKEN_GRANT = "refresh_token";
export const DEVICE_CODE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";

/*
 * Fetching a client's metadata document (a `client_id` that is an `https` URL). The document is a
 * few hundred bytes of JSON; anything far bigger or slower is not one.
 */
export const METADATA_DOCUMENT_MAX_BYTES = 5 * 1024;
export const METADATA_DOCUMENT_TIMEOUT_MS = 5000;
// How long, in seconds, a fetched document is reused when its `Cache-Control` doesn't say.
export const METADATA_DOCUMENT_DEFAULT_MAX_AGE = 5 * 60;
// The longest a fetched document is reused, whatever its `Cache-Control` says.
export const METADATA_DOCUMENT_MAX_MAX_AGE = 24 * 60 * 60;
/*
 * The shortest: a document that says `no-store` or `no-cache`, or one that couldn't be fetched or
 * read, is still reused this long, so a burst of requests doesn't fetch it once each.
 */
export const METADATA_DOCUMENT_MIN_MAX_AGE = 30;

// The algorithm Webiny signs its access tokens with.
export const SIGNING_ALGORITHM = "ES256";

// The build param `<OAuth grantLifetime={...} />` in `webiny.config.tsx` writes its settings to.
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
    deviceAuthorization: 10 * MINUTE,
    /*
     * How long a client that registered itself has for a user to approve it. Registration needs no
     * sign-in, so a client no one approves is deleted instead of kept forever.
     */
    unapprovedClient: DAY
} as const;

// How often a device may poll the token endpoint, in seconds (RFC 8628 `interval`).
export const DEFAULT_DEVICE_POLL_INTERVAL = 5;
