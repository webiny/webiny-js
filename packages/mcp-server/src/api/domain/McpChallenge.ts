import type { McpResource } from "./McpResource.js";

interface ChallengeError {
    code: "invalid_token";
    description: string;
}

/**
 * What a request to the MCP endpoint without a usable token is answered with: a 401 whose
 * `WWW-Authenticate` header (RFC 6750 §3, RFC 9728 §5.1) points the client to the resource's
 * metadata, from which it finds the authorization server and signs the user in.
 */
export class McpChallenge {
    private constructor(
        private readonly resource: McpResource,
        private readonly error: ChallengeError | null
    ) {}

    // No token at all: the client hasn't signed in yet, so the challenge carries no error.
    static missingToken(resource: McpResource): McpChallenge {
        return new McpChallenge(resource, null);
    }

    // A token that can't be used: expired, revoked, or for another resource or tenant.
    static invalidToken(resource: McpResource, description: string): McpChallenge {
        return new McpChallenge(resource, { code: "invalid_token", description });
    }

    get description(): string {
        if (this.error) {
            return this.error.description;
        }
        return "Sign in to Webiny to use this MCP server.";
    }

    toHeader(): string {
        const params = [`resource_metadata="${this.resource.metadataUrl}"`];
        if (this.error) {
            params.push(`error="${this.error.code}"`);
            // A quoted-string can't hold a double quote unescaped (RFC 7230 §3.2.6).
            params.push(`error_description="${this.error.description.replace(/["\\]/g, "'")}"`);
        }
        return `Bearer ${params.join(", ")}`;
    }

    toBody(): { error: string; error_description: string } {
        return {
            error: this.error?.code ?? "unauthorized",
            error_description: this.description
        };
    }
}
