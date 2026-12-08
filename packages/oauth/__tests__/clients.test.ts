import { describe, expect, it } from "vitest";
import { ClientCredentials } from "~/api/domain/ClientCredentials.js";
import { ClientMetadata } from "~/api/domain/ClientMetadata.js";
import { ClientMetadataDocumentUrl } from "~/api/domain/ClientMetadataDocumentUrl.js";
import { NotAnIpAddressError } from "~/api/domain/errors.js";
import { NetworkAddress } from "~/api/domain/NetworkAddress.js";
import { OAuthClient } from "~/api/domain/OAuthClient.js";
import { OAuthClientPolicy } from "~/api/domain/OAuthClientPolicy.js";
import { RedirectUri } from "~/api/domain/RedirectUri.js";

const DCR = { tokenEndpointAuthMethod: "client_secret_basic" as const };

const register = (raw: Record<string, unknown>) => {
    const metadata = ClientMetadata.parse(raw, DCR);
    if (metadata.isFail()) {
        throw metadata.error;
    }
    return OAuthClient.register({
        id: "client-1",
        metadata: metadata.value,
        now: 0,
        lifetime: 60
    });
};

const basic = (clientId: string, secret: string) => {
    const encoded = Buffer.from(`${clientId}:${secret}`).toString("base64");
    return `Basic ${encoded}`;
};

describe("Redirect URIs a client registers", () => {
    it("accepts https, and plain http only to a loopback address", () => {
        for (const allowed of [
            "https://claude.ai/api/mcp/auth_callback",
            "https://chatgpt.com/connector_platform_oauth_redirect",
            "http://127.0.0.1:53123/callback",
            "http://[::1]:49152/cb?x=1",
            "http://localhost:8080/callback"
        ]) {
            expect(RedirectUri.parse(allowed).isOk()).toBe(true);
        }

        for (const refused of [
            "http://evil.example.com/callback",
            "http://127.0.0.1.evil.example.com/callback",
            "https://user:pass@example.com/callback",
            "https://example.com/callback#fragment",
            "javascript:alert(1)",
            "not a url",
            ""
        ]) {
            const result = RedirectUri.parse(refused);
            expect(result.isFail()).toBe(true);
            expect(result.error.error).toBe("invalid_redirect_uri");
        }
    });

    it("matches exactly, except that a loopback redirect may use any port", () => {
        const { client } = register({
            redirect_uris: ["http://127.0.0.1/callback", "https://claude.ai/api/mcp/auth_callback"]
        });

        expect(client.allowsRedirect("http://127.0.0.1:53123/callback")).toBe(true);
        expect(client.allowsRedirect("http://127.0.0.1/callback")).toBe(true);
        expect(client.allowsRedirect("https://claude.ai/api/mcp/auth_callback")).toBe(true);

        expect(client.allowsRedirect("http://127.0.0.1:53123/other")).toBe(false);
        expect(client.allowsRedirect("http://[::1]:53123/callback")).toBe(false);
        expect(client.allowsRedirect("https://claude.ai:8443/api/mcp/auth_callback")).toBe(false);
        expect(client.allowsRedirect("https://claude.ai/api/mcp/auth_callback/")).toBe(false);
        expect(client.allowsRedirect("https://claude.ai/api/mcp/auth_callback?x=1")).toBe(false);
    });
});

describe("Client metadata", () => {
    it("gives a client that gets codes refresh tokens too, and defaults to a secret", () => {
        const metadata = ClientMetadata.parse(
            { client_name: "Claude", redirect_uris: ["https://claude.ai/cb"] },
            DCR
        );

        expect(metadata.value).toMatchObject({
            name: "Claude",
            grantTypes: ["authorization_code", "refresh_token"],
            tokenEndpointAuthMethod: "client_secret_basic",
            logoUri: null
        });
    });

    it("refuses what Webiny can't honour", () => {
        const refusals: Array<[Record<string, unknown>, string]> = [
            [
                { redirect_uris: ["https://a.example/cb"], grant_types: ["implicit"] },
                "invalid_client_metadata"
            ],
            [
                { redirect_uris: ["https://a.example/cb"], grant_types: ["refresh_token"] },
                "invalid_client_metadata"
            ],
            [
                { redirect_uris: ["https://a.example/cb"], response_types: ["token"] },
                "invalid_client_metadata"
            ],
            [
                {
                    redirect_uris: ["https://a.example/cb"],
                    token_endpoint_auth_method: "private_key_jwt"
                },
                "invalid_client_metadata"
            ],
            [
                { redirect_uris: ["https://a.example/cb"], logo_uri: "http://a.example/logo.png" },
                "invalid_client_metadata"
            ],
            [
                { redirect_uris: ["https://a.example/cb"], client_name: "x".repeat(101) },
                "invalid_client_metadata"
            ],
            [{ grant_types: ["authorization_code"] }, "invalid_redirect_uri"],
            [{ redirect_uris: ["http://a.example/cb"] }, "invalid_redirect_uri"]
        ];

        for (const [raw, error] of refusals) {
            const result = ClientMetadata.parse(raw, DCR);
            expect(result.isFail(), JSON.stringify(raw)).toBe(true);
            expect(result.error.error).toBe(error);
        }
    });

    it("leaves out grants Webiny doesn't offer instead of refusing the client", () => {
        // claude.ai's real metadata document (https://claude.ai/oauth/mcp-oauth-client-metadata).
        const metadata = ClientMetadata.parse(
            {
                client_id: "https://claude.ai/oauth/mcp-oauth-client-metadata",
                client_name: "Claude",
                client_uri: "https://claude.ai",
                redirect_uris: ["https://claude.ai/api/mcp/auth_callback"],
                grant_types: [
                    "authorization_code",
                    "refresh_token",
                    "urn:ietf:params:oauth:grant-type:jwt-bearer"
                ],
                response_types: ["code"],
                token_endpoint_auth_method: "none"
            },
            { tokenEndpointAuthMethod: "none" }
        );

        expect(metadata.isOk()).toBe(true);
        expect(metadata.value.grantTypes).toEqual(["authorization_code", "refresh_token"]);
    });

    it("lets a device-only client register without redirects", () => {
        const metadata = ClientMetadata.parse(
            {
                client_name: "CI job",
                grant_types: ["urn:ietf:params:oauth:grant-type:device_code"]
            },
            { tokenEndpointAuthMethod: "none" }
        );

        expect(metadata.value.grantTypes).toEqual([
            "refresh_token",
            "urn:ietf:params:oauth:grant-type:device_code"
        ]);
    });

    it("strips characters that could disguise a name, and names a nameless client by its redirect host", () => {
        const disguised = ClientMetadata.parse(
            { client_name: "Webiny‮ Admin\u0007", redirect_uris: ["https://a.example/cb"] },
            DCR
        );
        expect(disguised.value.name).toBe("Webiny Admin");

        const nameless = ClientMetadata.parse({ redirect_uris: ["https://a.example/cb"] }, DCR);
        expect(nameless.value.name).toBe("a.example");
    });
});

describe("Client authentication", () => {
    it("checks a confidential client's secret, sent either way, and never stores the secret", () => {
        const { client, secret } = register({ redirect_uris: ["https://a.example/cb"] });
        if (!secret) {
            throw new Error("A confidential client must get a secret.");
        }

        expect(client.isConfidential()).toBe(true);
        expect(client.toDto().secretHash).toBe(secret.hash());
        expect(JSON.stringify(client.toDto())).not.toContain(secret.toString());

        const viaBasic = ClientCredentials.fromRequest({}, basic("client-1", secret.toString()));
        expect(client.authenticate(viaBasic.value).isOk()).toBe(true);

        const viaPost = ClientCredentials.fromRequest(
            { client_id: "client-1", client_secret: secret.toString() },
            undefined
        );
        expect(client.authenticate(viaPost.value).isOk()).toBe(true);

        const wrong = ClientCredentials.fromRequest({}, basic("client-1", "wrong"));
        expect(client.authenticate(wrong.value).error.error).toBe("invalid_client");

        const none = ClientCredentials.fromRequest({ client_id: "client-1" }, undefined);
        expect(client.authenticate(none.value).error.error).toBe("invalid_client");
    });

    it("refuses a secret from a public client, and two ways of authenticating at once", () => {
        const { client, secret } = register({
            redirect_uris: ["https://a.example/cb"],
            token_endpoint_auth_method: "none"
        });
        expect(secret).toBe(null);
        expect(client.toDto().secretHash).toBe(null);

        const withSecret = ClientCredentials.fromRequest(
            { client_id: "client-1", client_secret: "s" },
            undefined
        );
        expect(client.authenticate(withSecret.value).error.error).toBe("invalid_client");

        const both = ClientCredentials.fromRequest(
            { client_id: "client-1", client_secret: "s" },
            basic("client-1", "s")
        );
        expect(both.error.error).toBe("invalid_request");

        const mismatched = ClientCredentials.fromRequest(
            { client_id: "client-2" },
            basic("client-1", "s")
        );
        expect(mismatched.error.error).toBe("invalid_client");
    });

    it("refuses a confidential client that has no secret on record, with or without a secret", () => {
        const { client } = register({ redirect_uris: ["https://a.example/cb"] });
        const { secretHash: _secretHash, ...stored } = client.toDto();
        const secretless = OAuthClient.fromStored(stored);
        expect(secretless.isConfidential()).toBe(true);

        const none = ClientCredentials.fromRequest({ client_id: "client-1" }, undefined);
        expect(secretless.authenticate(none.value).error.error).toBe("invalid_client");

        const any = ClientCredentials.fromRequest({}, basic("client-1", "anything"));
        expect(secretless.authenticate(any.value).error.error).toBe("invalid_client");
    });
});

describe("Stored clients", () => {
    it("fills in the values a stored client is missing", () => {
        const client = OAuthClient.fromStored({
            id: "client-1",
            name: "Old App",
            registration: "dynamic",
            tokenEndpointAuthMethod: "none",
            createdAt: 0
        });

        expect(client.redirectUris).toEqual([]);
        expect(client.grantTypes).toEqual([]);
        expect(client.logoUri).toBe(null);
        expect(client.clientUri).toBe(null);
        expect(client.toDto().secretHash).toBe(null);
    });
});

describe("Metadata document URLs", () => {
    it("accepts an https URL with a path, and nothing that could name the same document twice", () => {
        expect(
            ClientMetadataDocumentUrl.parse(
                "https://claude.ai/oauth/claude-code-client-metadata"
            ).isOk()
        ).toBe(true);

        for (const [refused, reason] of [
            ["https://claude.ai", "must have a path"],
            ["https://claude.ai/", "must have a path"],
            ["http://claude.ai/client.json", "must be https"],
            ["https://claude.ai/client.json#x", "must not have a fragment"],
            ["https://user@claude.ai/client.json", "must not carry credentials"],
            ["https://claude.ai/a/../client.json", '"." or ".." segments'],
            ["https://claude.ai/./client.json", '"." or ".." segments'],
            ["https://Claude.ai/client.json", 'normalized form, "https://claude.ai/client.json"'],
            [`https://claude.ai/${"a".repeat(2000)}`, "longer than 2000 characters"]
        ]) {
            const parsed = ClientMetadataDocumentUrl.parse(refused);
            expect(parsed.isFail(), refused).toBe(true);
            expect(parsed.error.message, refused).toContain(reason);
        }
    });
});

describe("Network addresses", () => {
    it("treats only public unicast addresses as public", () => {
        for (const address of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"]) {
            expect(NetworkAddress.parse(address).value.isPublic(), address).toBe(true);
        }

        for (const address of [
            "127.0.0.1",
            "10.1.2.3",
            "172.16.0.1",
            "192.168.1.1",
            "169.254.169.254",
            "100.64.0.1",
            "0.0.0.0",
            "224.0.0.1",
            "::1",
            "::",
            "fe80::1",
            "fd00::1",
            "::ffff:127.0.0.1",
            "::ffff:a9fe:a9fe",
            "[::1]"
        ]) {
            expect(NetworkAddress.parse(address).value.isPublic(), address).toBe(false);
        }

        const hostName = NetworkAddress.parse("claude.ai");
        expect(hostName.isFail()).toBe(true);
        expect(hostName.error).toBeInstanceOf(NotAnIpAddressError);
    });
});

describe("Client policy", () => {
    it("is open by default", () => {
        const policy = OAuthClientPolicy.create();

        expect(policy.dynamicRegistration).toBe(true);
        expect(policy.metadataDocuments).toBe(true);
        expect(policy.allowsRedirect(RedirectUri.from("https://anything.example/cb"))).toBe(true);
    });

    it("allows only the listed hosts, with wildcards for subdomains", () => {
        const policy = OAuthClientPolicy.create({
            allowedRedirectHosts: ["claude.ai", "*.example.com", "localhost"]
        });

        expect(policy.allowsRedirect(RedirectUri.from("https://claude.ai/cb"))).toBe(true);
        expect(policy.allowsRedirect(RedirectUri.from("https://app.example.com/cb"))).toBe(true);
        expect(policy.allowsRedirect(RedirectUri.from("http://localhost:3000/cb"))).toBe(true);

        expect(policy.allowsRedirect(RedirectUri.from("https://example.com/cb"))).toBe(false);
        expect(policy.allowsRedirect(RedirectUri.from("https://evil-claude.ai/cb"))).toBe(false);
        expect(policy.allowsRedirect(RedirectUri.from("http://127.0.0.1:3000/cb"))).toBe(false);
    });

    it("takes a single host name as a list of one", () => {
        const policy = OAuthClientPolicy.create({ allowedRedirectHosts: "Claude.ai" });

        expect(policy.allowsRedirect(RedirectUri.from("https://claude.ai/cb"))).toBe(true);
        expect(policy.allowsRedirect(RedirectUri.from("https://evil.example/cb"))).toBe(false);
    });

    it("allows no host when the list is malformed, never every host", () => {
        for (const malformed of [123, true, { host: "claude.ai" }, "", [123]]) {
            const policy = OAuthClientPolicy.create({ allowedRedirectHosts: malformed });
            const uri = RedirectUri.from("https://claude.ai/cb");
            expect(policy.allowsRedirect(uri), JSON.stringify(malformed)).toBe(false);
            expect(policy.describeAllowedRedirectHosts()).toBe("no host");
        }
    });
});
