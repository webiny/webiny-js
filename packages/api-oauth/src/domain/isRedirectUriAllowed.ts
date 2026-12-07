import type { OAuthClient } from "./OAuthClient.js";

const LOOPBACK_HOSTS = ["127.0.0.1", "[::1]"];

/*
 * A native app's loopback redirect (RFC 8252 §7.3): plain http to a loopback IP literal, any port,
 * any path. `localhost` is refused, as §8.3 advises: it can resolve to something other than the
 * loopback interface. No credentials and no fragment, which a redirect must never carry (RFC 6749
 * §3.1.2).
 */
const isLoopbackRedirectUri = (redirectUri: string): boolean => {
    let url: URL;
    try {
        url = new URL(redirectUri);
    } catch {
        return false;
    }

    if (url.protocol !== "http:") {
        return false;
    }
    if (!LOOPBACK_HOSTS.includes(url.hostname)) {
        return false;
    }
    if (url.username || url.password) {
        return false;
    }
    return !redirectUri.includes("#");
};

/** Whether the client may be sent back to `redirectUri`. */
export const isRedirectUriAllowed = (client: OAuthClient, redirectUri: string): boolean => {
    if (client.redirectUris === "loopback") {
        return isLoopbackRedirectUri(redirectUri);
    }
    return false;
};
