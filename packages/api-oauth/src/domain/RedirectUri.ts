import type { OAuthClient } from "./OAuthClient.js";

/** A URL the authorization server sends the browser to, with a response in its query. */
export class RedirectUri {
    private static readonly LOOPBACK_HOSTS = ["127.0.0.1", "[::1]"];

    private constructor(private readonly uri: string) {}

    static from(uri: string): RedirectUri {
        return new RedirectUri(uri);
    }

    /** Whether `client` may be sent back to this URI. */
    isAllowedFor(client: OAuthClient): boolean {
        if (client.redirectUris === "loopback") {
            return this.isLoopback();
        }
        return false;
    }

    /**
     * The URI with `params` added to its query (RFC 6749 §4.1.2), keeping whatever query it already
     * had. Every authorization response carries `iss` (RFC 9207), so the client can tell which
     * server answered.
     */
    withParams(params: Record<string, string>): string {
        const url = new URL(this.uri);
        for (const [key, value] of Object.entries(params)) {
            url.searchParams.set(key, value);
        }
        return url.toString();
    }

    /** `host:port`, for the consent screen: where the code is going. */
    host(): string {
        return new URL(this.uri).host;
    }

    toString(): string {
        return this.uri;
    }

    /*
     * A native app's loopback redirect (RFC 8252 §7.3): plain http to a loopback IP literal, any
     * port, any path. `localhost` is refused, as §8.3 advises: it can resolve to something other
     * than the loopback interface. No credentials and no fragment, which a redirect must never
     * carry (RFC 6749 §3.1.2).
     */
    private isLoopback(): boolean {
        let url: URL;
        try {
            url = new URL(this.uri);
        } catch {
            return false;
        }

        if (url.protocol !== "http:") {
            return false;
        }
        if (!RedirectUri.LOOPBACK_HOSTS.includes(url.hostname)) {
            return false;
        }
        if (url.username || url.password) {
            return false;
        }
        return !this.uri.includes("#");
    }
}
