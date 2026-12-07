import { z } from "zod";
import { ApiUrl } from "./ApiUrl.js";
import { CLIENT_ID } from "./constants.js";
import { SCOPE } from "./constants.js";

const schema = z.object({
    issuer: z.string().url(),
    authorization_endpoint: z.string().url(),
    token_endpoint: z.string().url(),
    device_authorization_endpoint: z.string().url().optional(),
    revocation_endpoint: z.string().url().optional(),
    code_challenge_methods_supported: z.array(z.string()),
    scopes_supported: z.array(z.string())
});

interface AuthorizationUrlParams {
    redirectUri: string;
    state: string;
    codeChallenge: string;
}

/**
 * A Webiny authorization server's RFC 8414 metadata: every endpoint the CLI uses comes from here,
 * never from a path it guesses.
 */
export class AuthorizationServerMetadata {
    private constructor(private readonly data: z.infer<typeof schema>) {}

    /**
     * `null` when the body isn't the metadata of a server webinyctl can log in to: not RFC 8414,
     * no S256 PKCE, or no `webiny` scope (another product's authorization server).
     */
    static parse(body: unknown): AuthorizationServerMetadata | null {
        const parsed = schema.safeParse(body);
        if (!parsed.success) {
            return null;
        }
        if (!parsed.data.code_challenge_methods_supported.includes("S256")) {
            return null;
        }
        if (!parsed.data.scopes_supported.includes(SCOPE)) {
            return null;
        }
        return new AuthorizationServerMetadata(parsed.data);
    }

    get issuer(): string {
        return this.data.issuer;
    }

    get tokenEndpoint(): string {
        return this.data.token_endpoint;
    }

    get revocationEndpoint(): string | null {
        return this.data.revocation_endpoint ?? null;
    }

    get deviceAuthorizationEndpoint(): string | null {
        return this.data.device_authorization_endpoint ?? null;
    }

    /**
     * RFC 8414 §3.3: metadata only counts for the URL it was fetched for when its `issuer` is that
     * URL. Webiny's issuer is its API URL, so another URL on the same host (Admin's, the site's)
     * that happens to answer with the metadata is not the API.
     */
    isFor(apiUrl: ApiUrl): boolean {
        const issuer = ApiUrl.parse(this.data.issuer);
        if (issuer.isFail()) {
            return false;
        }
        return issuer.value.equals(apiUrl);
    }

    /** The authorization code request (RFC 6749 §4.1.1) with PKCE S256 (RFC 7636 §4.3). */
    authorizationUrl(params: AuthorizationUrlParams): string {
        const url = new URL(this.data.authorization_endpoint);
        url.searchParams.set("response_type", "code");
        url.searchParams.set("client_id", CLIENT_ID);
        url.searchParams.set("redirect_uri", params.redirectUri);
        url.searchParams.set("scope", SCOPE);
        url.searchParams.set("state", params.state);
        url.searchParams.set("code_challenge", params.codeChallenge);
        url.searchParams.set("code_challenge_method", "S256");
        return url.toString();
    }

    /**
     * RFC 9207: an authorization response's `iss` must be this server's issuer. A response with
     * none is accepted, as servers that don't send it are allowed to.
     */
    isIssuedHere(iss: string | null): boolean {
        if (iss === null) {
            return true;
        }
        return iss === this.data.issuer;
    }
}
