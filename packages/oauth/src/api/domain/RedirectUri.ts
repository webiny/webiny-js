import { Result } from "@webiny/feature/api";
import { OAuthProtocolError } from "./OAuthProtocolError.js";

/** A URL the authorization server sends the browser to, with a response in its query. */
export class RedirectUri {
    /*
     * RFC 8252 §7.3's loopback addresses. `localhost` is in the list although §8.3 advises against
     * it, because MCP clients such as Claude Code register `http://localhost:<port>/callback`.
     */
    private static readonly LOOPBACK_HOSTS = ["127.0.0.1", "[::1]", "localhost"];
    private static readonly MAX_LENGTH = 2000;

    private constructor(private readonly uri: string) {}

    /** A URI already checked: one a client registered, or one the server builds itself. */
    static from(uri: string): RedirectUri {
        return new RedirectUri(uri);
    }

    /**
     * A redirect URI a client registers (RFC 7591 §2): an absolute `https` URL, or plain `http` to
     * a loopback address for a native app (RFC 8252 §7.3). Never with credentials or a fragment
     * (RFC 6749 §3.1.2).
     */
    static parse(uri: unknown): Result<RedirectUri, OAuthProtocolError> {
        if (typeof uri !== "string" || uri.length === 0) {
            return Result.fail(OAuthProtocolError.invalidRedirectUri("A redirect URI is empty."));
        }
        if (uri.length > RedirectUri.MAX_LENGTH) {
            return Result.fail(
                OAuthProtocolError.invalidRedirectUri(
                    `A redirect URI is longer than ${RedirectUri.MAX_LENGTH} characters.`
                )
            );
        }

        const url = URL.parse(uri);
        if (!url) {
            return Result.fail(
                OAuthProtocolError.invalidRedirectUri(`"${uri}" is not an absolute URL.`)
            );
        }
        if (url.username || url.password || uri.includes("#")) {
            return Result.fail(
                OAuthProtocolError.invalidRedirectUri(
                    `"${uri}" may not carry credentials or a fragment.`
                )
            );
        }

        const candidate = new RedirectUri(uri);
        if (url.protocol === "https:" || candidate.isLoopback()) {
            return Result.ok(candidate);
        }
        return Result.fail(
            OAuthProtocolError.invalidRedirectUri(
                `"${uri}" must use https, or plain http to a loopback address (127.0.0.1, [::1] or localhost).`
            )
        );
    }

    /** Plain `http` to a loopback address: a native app listening on the user's own machine. */
    isLoopback(): boolean {
        const url = URL.parse(this.uri);
        if (!url || url.protocol !== "http:") {
            return false;
        }
        return RedirectUri.LOOPBACK_HOSTS.includes(url.hostname);
    }

    /**
     * Whether this URI, from an authorization request, is the `registered` one. The comparison is
     * exact (OAuth 2.1 §4.1.1), except that a loopback redirect may use any port: a native app gets
     * whichever port is free when it starts (RFC 8252 §7.3).
     */
    matches(registered: RedirectUri): boolean {
        if (this.uri === registered.uri) {
            return true;
        }
        if (!this.isLoopback() || !registered.isLoopback()) {
            return false;
        }

        const url = new URL(this.uri);
        const expected = new URL(registered.uri);
        if (this.uri.includes("#") || url.username || url.password) {
            return false;
        }
        return (
            url.hostname === expected.hostname &&
            url.pathname === expected.pathname &&
            url.search === expected.search
        );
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

    /** The host name alone, lower case: what a project's allowed redirect hosts are matched with. */
    hostname(): string {
        return new URL(this.uri).hostname.toLowerCase();
    }

    toString(): string {
        return this.uri;
    }
}
