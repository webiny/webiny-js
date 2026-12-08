import { MCP_RESOURCE_PATH } from "./constants.js";
import { PROTECTED_RESOURCE_METADATA_PATH } from "./constants.js";

// RFC 9728 §2: what a protected resource publishes about itself.
export interface ProtectedResourceMetadata {
    resource: string;
    authorization_servers: string[];
    bearer_methods_supported: string[];
    scopes_supported: string[];
    resource_name: string;
}

export interface ProtectedResourceMetadataParams {
    // The authorization server's issuer: the API itself.
    authorizationServer: string;
    scopes: string[];
}

/**
 * The MCP endpoint as an OAuth protected resource (RFC 9728): its URL, `<api>/mcp`, which is also
 * the audience of the tokens it accepts, and where its metadata is published.
 */
export class McpResource {
    private constructor(private readonly url: URL) {}

    // The endpoint of the API at `apiUrl`, e.g. `https://example.com/api` → `https://example.com/api/mcp`.
    static under(apiUrl: string): McpResource {
        const base = apiUrl.replace(/\/+$/, "");
        return new McpResource(new URL(`${base}${MCP_RESOURCE_PATH}`));
    }

    /**
     * Where the metadata is (RFC 9728 §3.1): the well-known path at the origin's root with the
     * resource's path after it, e.g. `https://example.com/.well-known/oauth-protected-resource/api/mcp`.
     */
    get metadataUrl(): string {
        return `${this.url.origin}${this.metadataPath()}`;
    }

    /** Whether a request for `path` (as the API sees it) asks for this resource's metadata. */
    publishesMetadataAt(path: string): boolean {
        return path.replace(/\/+$/, "") === this.metadataPath();
    }

    toMetadata(params: ProtectedResourceMetadataParams): ProtectedResourceMetadata {
        return {
            resource: this.toString(),
            authorization_servers: [params.authorizationServer],
            bearer_methods_supported: ["header"],
            scopes_supported: [...params.scopes],
            resource_name: "Webiny"
        };
    }

    toString(): string {
        return this.url.toString();
    }

    private metadataPath(): string {
        return `${PROTECTED_RESOURCE_METADATA_PATH}${this.url.pathname}`;
    }
}
