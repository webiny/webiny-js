// The first-party client Webiny's authorization server knows: public, PKCE, loopback redirects.
export const CLIENT_ID = "webinyctl";

// The only scope Webiny advertises. A token can do everything its user can do in its tenant.
export const SCOPE = "webiny";

// The name the binary is run as, in every command we tell a person or an agent to run.
export const BINARY_NAME = "webinyctl";

// The service name credentials are stored under in the OS keychain.
export const KEYCHAIN_SERVICE = "webinyctl";

// Environment variables a person or a script can set.
export const ENV_HOME = "WEBINYCTL_HOME";
export const ENV_PROFILE = "WEBINYCTL_PROFILE";
export const ENV_CREDENTIAL_STORE = "WEBINYCTL_CREDENTIAL_STORE";

// Refresh the access token when it has less than this many seconds left.
export const REFRESH_AHEAD_SECONDS = 60;

// How long a browser login waits for the person to approve, in seconds.
export const BROWSER_LOGIN_TIMEOUT_SECONDS = 5 * 60;

// RFC 8628 §3.5: a `slow_down` answer adds this many seconds to the polling interval.
export const DEVICE_SLOW_DOWN_SECONDS = 5;

// RFC 8628 §3.2: the interval to use when the server doesn't send one.
export const DEFAULT_DEVICE_POLL_INTERVAL = 5;

// The path of the loopback listener's redirect URI.
export const LOOPBACK_CALLBACK_PATH = "/callback";
