import { describe, expect, it, vi } from "vitest";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { DEFAULT_LIFETIMES } from "~/api/domain/constants.js";
import { OpaqueToken } from "~/api/domain/OpaqueToken.js";
import { ClientRepository } from "~/api/features/clients/abstractions.js";
import { TEST_API_URL } from "./helpers/createOAuthTestHandler.js";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";
import { createOAuthClient, createPkce } from "./helpers/oauthClient.js";

const REDIRECT = "https://claude.ai/api/mcp/auth_callback";

type Handler = ReturnType<typeof createOAuthTestHandler>;

// The client as storage holds it, read in root's scope.
const readStoredClient = async (handler: Handler, clientId: string) => {
    const root = await handler.getRootContainer();
    const stored = await root.resolve(TenantScopes).withRootTenant(scope => {
        return scope.resolve(ClientRepository).get(clientId);
    });
    return stored.value!;
};

/*
 * A registered client's whole login: authorize, the user allows it in Admin, and the code is
 * exchanged, authenticated with `auth` (form fields and headers).
 */
const loginAs = async (
    handler: Handler,
    clientId: string,
    auth: { form?: Record<string, string>; headers?: Record<string, string> } = {}
) => {
    const client = createOAuthClient(handler);
    const pkce = createPkce();
    const authorize = await handler.request({
        path: "/oauth/authorize",
        query: {
            response_type: "code",
            client_id: clientId,
            redirect_uri: REDIRECT,
            state: "s",
            code_challenge: pkce.challenge,
            code_challenge_method: "S256"
        }
    });
    expect(authorize.statusCode).toBe(302);
    const requestId = new URL(authorize.headers!.location).searchParams.get("request")!;

    const decision = await client.approve(requestId);
    expect(decision.error).toBe(null);
    const redirect = new URL(decision.data.redirectUrl);
    expect(`${redirect.origin}${redirect.pathname}`).toBe(REDIRECT);

    return handler.postForm(
        "/oauth/token",
        {
            grant_type: "authorization_code",
            code: redirect.searchParams.get("code")!,
            code_verifier: pkce.verifier,
            redirect_uri: REDIRECT,
            ...auth.form
        },
        auth.headers
    );
};

describe("Dynamic client registration (RFC 7591)", () => {
    it("registers a public client that then completes authorize, consent and token", async () => {
        const handler = createOAuthTestHandler();

        const registered = await handler.postJson("/oauth/register", {
            client_name: "Claude",
            redirect_uris: [REDIRECT],
            grant_types: ["authorization_code", "refresh_token"],
            token_endpoint_auth_method: "none",
            logo_uri: "https://claude.ai/logo.png"
        });

        expect(registered.statusCode).toBe(201);
        expect(registered.headers!["cache-control"]).toBe("no-store");
        expect(registered.body).toMatchObject({
            client_name: "Claude",
            redirect_uris: [REDIRECT],
            grant_types: ["authorization_code", "refresh_token"],
            response_types: ["code"],
            token_endpoint_auth_method: "none",
            logo_uri: "https://claude.ai/logo.png"
        });
        expect(registered.body.client_secret).toBeUndefined();

        const clientId = registered.body.client_id;
        const tokens = await loginAs(handler, clientId, { form: { client_id: clientId } });
        expect(tokens.statusCode).toBe(200);
        expect(tokens.body).toMatchObject({ token_type: "Bearer", tenants: ["root"] });
    });

    it("lets a registration no user approved lapse, and keeps one a user approved", async () => {
        const handler = createOAuthTestHandler();
        const register = async (name: string) => {
            const registered = await handler.postJson("/oauth/register", {
                client_name: name,
                redirect_uris: [REDIRECT],
                token_endpoint_auth_method: "none"
            });
            expect(registered.statusCode).toBe(201);
            return registered.body.client_id as string;
        };

        const before = Date.now();
        const abandoned = await register("Abandoned");
        const stored = await readStoredClient(handler, abandoned);
        expect(stored.awaitsApproval()).toBe(true);
        expect(stored.expiresAt).toBeGreaterThanOrEqual(
            before + DEFAULT_LIFETIMES.unapprovedClient * 1000
        );

        const approved = await register("Approved");
        const tokens = await loginAs(handler, approved, { form: { client_id: approved } });
        expect(tokens.statusCode).toBe(200);
        expect((await readStoredClient(handler, approved)).expiresAt).toBe(null);

        // A day later, the client no one approved is gone; the approved one stays.
        const later = Date.now() + DEFAULT_LIFETIMES.unapprovedClient * 1000 + 1;
        const clock = vi.spyOn(Date, "now").mockReturnValue(later);
        try {
            const root = await handler.getRootContainer();
            const lookup = (clientId: string) => {
                return root.resolve(TenantScopes).withRootTenant(scope => {
                    return scope.resolve(ClientRepository).get(clientId);
                });
            };
            expect((await lookup(abandoned)).error?.code).toBe("OAuth/Client/Unknown");
            expect((await lookup(approved)).isOk()).toBe(true);
        } finally {
            clock.mockRestore();
        }
    });

    it("gives a confidential client a secret once, stores only its hash, and requires it", async () => {
        const handler = createOAuthTestHandler();

        const registered = await handler.postJson("/oauth/register", {
            client_name: "ChatGPT",
            redirect_uris: [REDIRECT]
        });
        expect(registered.statusCode).toBe(201);
        expect(registered.body.token_endpoint_auth_method).toBe("client_secret_basic");
        expect(registered.body.client_secret_expires_at).toBe(0);

        const { client_id: clientId, client_secret: secret } = registered.body;
        const stored = await readStoredClient(handler, clientId);
        expect(stored.toDto().secretHash).toBe(OpaqueToken.from(secret).hash());
        expect(JSON.stringify(stored.toDto())).not.toContain(secret);

        // Without the secret, the code isn't exchanged.
        const unauthenticated = await loginAs(handler, clientId, { form: { client_id: clientId } });
        expect(unauthenticated.statusCode).toBe(401);
        expect(unauthenticated.body.error).toBe("invalid_client");

        const wrong = await loginAs(handler, clientId, {
            form: { client_id: clientId, client_secret: "wrong" }
        });
        expect(wrong.statusCode).toBe(401);

        const basic = Buffer.from(`${clientId}:${secret}`).toString("base64");
        const viaBasic = await loginAs(handler, clientId, {
            headers: { authorization: `Basic ${basic}` }
        });
        expect(viaBasic.statusCode).toBe(200);

        const viaPost = await loginAs(handler, clientId, {
            form: { client_id: clientId, client_secret: secret }
        });
        expect(viaPost.statusCode).toBe(200);
    });

    it("refuses bad redirects and auth methods it can't check", async () => {
        const handler = createOAuthTestHandler();

        const insecure = await handler.postJson("/oauth/register", {
            redirect_uris: ["http://claude.ai/callback"]
        });
        expect(insecure.statusCode).toBe(400);
        expect(insecure.body.error).toBe("invalid_redirect_uri");

        const fragment = await handler.postJson("/oauth/register", {
            redirect_uris: ["https://claude.ai/callback#x"]
        });
        expect(fragment.body.error).toBe("invalid_redirect_uri");

        const missing = await handler.postJson("/oauth/register", { client_name: "No redirects" });
        expect(missing.body.error).toBe("invalid_redirect_uri");

        const jwtAuth = await handler.postJson("/oauth/register", {
            redirect_uris: [REDIRECT],
            token_endpoint_auth_method: "private_key_jwt"
        });
        expect(jwtAuth.body.error).toBe("invalid_client_metadata");

        const notJson = await handler.request({
            method: "POST",
            path: "/oauth/register",
            body: "{ not json"
        });
        expect(notJson.body.error).toBe("invalid_client_metadata");
    });

    it("refuses a redirect to a host the project didn't allow, at registration and at authorize", async () => {
        const handler = createOAuthTestHandler({
            config: { clients: { allowedRedirectHosts: ["claude.ai"] } }
        });

        const refused = await handler.postJson("/oauth/register", {
            redirect_uris: ["https://evil.example.com/callback"],
            token_endpoint_auth_method: "none"
        });
        expect(refused.statusCode).toBe(400);
        expect(refused.body).toMatchObject({ error: "invalid_redirect_uri" });
        expect(refused.body.error_description).toContain("only accepts redirects to claude.ai");

        const allowed = await handler.postJson("/oauth/register", {
            redirect_uris: [REDIRECT],
            token_endpoint_auth_method: "none"
        });
        expect(allowed.statusCode).toBe(201);

        // A client known before the policy narrowed is held to it at authorize: the test client's
        // loopback redirect isn't on the list any more, so the browser isn't sent there.
        const client = createOAuthClient(handler);
        const { response } = await client.authorize();
        expect(response.statusCode).toBe(400);
        expect(response.headers!.location).toBeUndefined();
        expect(response.body).toContain("only accepts redirects to claude.ai");
    });

    it("can be turned off, and then isn't advertised", async () => {
        const handler = createOAuthTestHandler({
            config: { clients: { dynamicRegistration: false } }
        });

        const registered = await handler.postJson("/oauth/register", {
            redirect_uris: [REDIRECT]
        });
        expect(registered.statusCode).toBe(400);
        expect(registered.body.error).toBe("access_denied");

        const metadata = await handler.request({ path: "/.well-known/oauth-authorization-server" });
        expect(metadata.body.registration_endpoint).toBeUndefined();
    });

    it("advertises registration and the client authentication methods in the server metadata", async () => {
        const handler = createOAuthTestHandler();

        const metadata = await handler.request({ path: "/.well-known/oauth-authorization-server" });

        expect(metadata.body).toMatchObject({
            registration_endpoint: `${TEST_API_URL}/oauth/register`,
            client_id_metadata_document_supported: true,
            token_endpoint_auth_methods_supported: [
                "none",
                "client_secret_post",
                "client_secret_basic"
            ]
        });
    });

    it("refuses an unknown client and a redirect the client didn't register", async () => {
        const handler = createOAuthTestHandler();
        const client = createOAuthClient(handler);

        const unknown = await client.authorize({ client_id: "never-registered" });
        expect(unknown.response.statusCode).toBe(400);
        expect(unknown.response.body).toContain("Unknown client");

        const unregistered = await client.authorize({
            redirect_uri: "https://claude.ai/api/mcp/auth_callback"
        });
        expect(unregistered.response.statusCode).toBe(400);
        expect(unregistered.response.headers!.location).toBeUndefined();
    });
});
