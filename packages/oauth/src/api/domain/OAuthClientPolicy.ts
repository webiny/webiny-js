import type { RedirectUri } from "./RedirectUri.js";

/** The `clients` prop of `<OAuth />`, as the project wrote it (it reaches the API as a build param). */
export interface OAuthClientPolicyInput {
    // Host names a client may send the browser back to: `claude.ai`, or `*.example.com` for any
    // subdomain. Leaving it out allows every host; anything else that isn't a host name allows none.
    allowedRedirectHosts?: unknown;
    // `false` turns off `POST /oauth/register` (RFC 7591).
    dynamicRegistration?: unknown;
    // `false` stops accepting an `https` URL as a `client_id` (Client ID Metadata Documents).
    metadataDocuments?: unknown;
}

/**
 * Which clients the authorization server accepts. Open by default: any client may register or
 * name itself by its metadata document, and the person still approves each one on the consent
 * screen. A project narrows it with `<OAuth clients={{ ... }} />` in its `webiny.config.tsx`.
 */
export class OAuthClientPolicy {
    private constructor(
        // `null`: every host.
        private readonly allowedRedirectHosts: string[] | null,
        public readonly dynamicRegistration: boolean,
        public readonly metadataDocuments: boolean
    ) {}

    /**
     * Turns the raw build param into a valid policy. Only leaving `allowedRedirectHosts` out allows
     * every host: a single host name is a list of one, and a value that is neither restricts to the
     * valid host names in it (none, if there are none), so a mistyped restriction never opens up.
     */
    static create(input: OAuthClientPolicyInput = {}): OAuthClientPolicy {
        return new OAuthClientPolicy(
            OAuthClientPolicy.parseHosts(input.allowedRedirectHosts),
            input.dynamicRegistration !== false,
            input.metadataDocuments !== false
        );
    }

    private static parseHosts(input: unknown): string[] | null {
        if (input === undefined || input === null) {
            return null;
        }

        const candidates: unknown[] = Array.isArray(input) ? input : [input];
        const hosts: string[] = [];
        for (const host of candidates) {
            if (typeof host === "string" && host.trim()) {
                hosts.push(host.trim().toLowerCase());
            }
        }
        return hosts;
    }

    /** Whether a client may send the browser back to `uri`, by its host name. */
    allowsRedirect(uri: RedirectUri): boolean {
        if (this.allowedRedirectHosts === null) {
            return true;
        }

        const hostname = uri.hostname();
        return this.allowedRedirectHosts.some(allowed => {
            if (allowed.startsWith("*.")) {
                return hostname.endsWith(allowed.slice(1));
            }
            return hostname === allowed;
        });
    }

    /** For an error message: which hosts are allowed. */
    describeAllowedRedirectHosts(): string {
        if (this.allowedRedirectHosts === null) {
            return "any host";
        }
        if (this.allowedRedirectHosts.length === 0) {
            return "no host";
        }
        return this.allowedRedirectHosts.join(", ");
    }
}
