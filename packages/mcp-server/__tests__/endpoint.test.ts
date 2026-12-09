import { describe, expect, it } from "vitest";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import {
    MCP_URL,
    TEST_API_URL,
    USER,
    createMcpTestHandler
} from "./helpers/createMcpTestHandler.js";

const METADATA_PATH = "/.well-known/oauth-protected-resource/mcp";
const METADATA_URL = `${TEST_API_URL}${METADATA_PATH}`;

const initialize = {
    jsonrpc: "2.0" as const,
    id: 1,
    method: "initialize",
    params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "1.0.0" }
    }
};

describe("The MCP endpoint", () => {
    it("is off when the license doesn't sell it, even with the config on", async () => {
        const handler = createMcpTestHandler({
            license: createTestWcpLicense(),
            featureFlags: { aiPowerups: { mcp: true } }
        });

        const endpoint = await handler.mcp(initialize, null);
        expect(endpoint.statusCode).toBe(404);

        const metadata = await handler.request({ path: METADATA_PATH });
        expect(metadata.statusCode).toBe(404);
    });

    it("is off with `aiPowerups: { mcp: false }`: no endpoint, no metadata, no tokens for it", async () => {
        const handler = createMcpTestHandler({ featureFlags: { aiPowerups: { mcp: false } } });

        const endpoint = await handler.mcp(initialize, null);
        expect(endpoint.statusCode).toBe(404);

        const metadata = await handler.request({ path: METADATA_PATH });
        expect(metadata.statusCode).toBe(404);

        // The OAuth server knows no `<api>/mcp` resource, so the client is sent back refused.
        const registered = await handler.request({
            method: "POST",
            path: "/oauth/register",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                client_name: "Test MCP Client",
                redirect_uris: ["http://127.0.0.1:53999/callback"],
                token_endpoint_auth_method: "none"
            })
        });
        const authorized = await handler.request({
            path: "/oauth/authorize",
            query: {
                response_type: "code",
                client_id: registered.body.client_id,
                redirect_uri: "http://127.0.0.1:53999/callback",
                state: "s",
                code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
                code_challenge_method: "S256",
                resource: MCP_URL
            }
        });
        expect(authorized.statusCode).toBe(302);
        expect(new URL(authorized.headers!.location).searchParams.get("error")).toBe(
            "invalid_target"
        );
    });

    it("answers a request without a token with a 401 that points to its metadata", async () => {
        const handler = createMcpTestHandler();

        const response = await handler.mcp(initialize, null);

        expect(response.statusCode).toBe(401);
        expect(response.headers!["www-authenticate"]).toBe(
            `Bearer resource_metadata="${METADATA_URL}"`
        );
    });

    it("publishes protected resource metadata that names this API as the authorization server", async () => {
        const handler = createMcpTestHandler();

        const response = await handler.request({ path: METADATA_PATH });

        expect(response.statusCode).toBe(200);
        expect(response.body).toEqual({
            resource: MCP_URL,
            authorization_servers: [TEST_API_URL],
            bearer_methods_supported: ["header"],
            scopes_supported: ["webiny"],
            resource_name: "Webiny"
        });

        // Only at the path RFC 9728 derives from the resource.
        const elsewhere = await handler.request({
            path: "/.well-known/oauth-protected-resource/other"
        });
        expect(elsewhere.statusCode).toBe(404);
    });

    it("refuses a token for the API itself, or one that isn't a Webiny token", async () => {
        const handler = createMcpTestHandler();
        const { accessToken } = await handler.connect({ resource: TEST_API_URL });

        for (const token of [accessToken, "not-a-token"]) {
            const response = await handler.mcp(initialize, token);
            expect(response.statusCode).toBe(401);
            const challenge = response.headers!["www-authenticate"];
            expect(challenge).toContain(`resource_metadata="${METADATA_URL}"`);
            expect(challenge).toContain('error="invalid_token"');
        }
    });

    it("speaks MCP: initialize, ping, then the tools", async () => {
        const handler = createMcpTestHandler();
        const { accessToken } = await handler.connect();
        handler.setPermissions(USER.id, [{ name: "*" }]);

        const initialized = await handler.mcp(initialize, accessToken);
        expect(initialized.statusCode).toBe(200);
        expect(initialized.body.result.serverInfo.name).toBe("webiny");
        expect(initialized.body.result.capabilities.tools).toBeDefined();
        expect(initialized.body.result.instructions).toContain("listContentModels");

        // A notification gets no answer.
        const notified = await handler.mcp(
            { jsonrpc: "2.0", method: "notifications/initialized" },
            accessToken
        );
        expect(notified.statusCode).toBe(202);

        const pinged = await handler.mcp({ jsonrpc: "2.0", id: 2, method: "ping" }, accessToken);
        expect(pinged.body.result).toEqual({});

        const tools = await handler.listTools(accessToken);
        const names = tools.map(tool => tool.name);
        // The Admin assistant's tools, and the MCP-only session tool.
        for (const name of [
            "listContentModels",
            "describeContentModel",
            "queryEntries",
            "createEntry",
            "updateEntry",
            "publishEntry",
            "getCurrentSession"
        ]) {
            expect(names).toContain(name);
        }

        const list = tools.find(tool => tool.name === "listContentModels")!;
        expect(list.title).toBe("List content models");
        expect(list.annotations).toEqual({ readOnlyHint: true, idempotentHint: true });
        expect(list.inputSchema.type).toBe("object");
        expect(list.inputSchema.properties.includeSystem.type).toBe("boolean");
    });

    it("runs tools as the token's user, in the tenant the token was granted in", async () => {
        const handler = createMcpTestHandler();
        await handler.createTenant("acme", "Acme");

        const { accessToken, clientId } = await handler.connect({ tenant: "acme" });
        handler.setPermissions(USER.id, [{ name: "*" }]);

        // No `x-tenant`: MCP clients can't send one, the token says which tenant.
        const session = await handler.callTool(accessToken, "getCurrentSession");
        expect(session.result.isError).toBeUndefined();
        expect(session.result.structuredContent).toMatchObject({
            identity: { id: USER.id, displayName: "Jane Doe", email: "jane@example.com" },
            tenant: { id: "acme", name: "Acme" },
            tenants: [{ id: "acme", name: "Acme" }],
            client: { id: clientId, name: "Test MCP Client" }
        });
    });

    it("gives a user without CMS access tool errors, and access on the next call once a role allows it", async () => {
        const handler = createMcpTestHandler();
        const { accessToken } = await handler.connect();

        // Access to File Manager only: the connection works, the CMS tools don't.
        handler.setPermissions(USER.id, [{ name: "fm.*" }]);
        const refused = await handler.callTool(accessToken, "listContentModels");
        expect(refused.result.isError).toBe(true);
        expect(refused.result.content[0].text).toMatch(/^Could not list content models: Not al/);

        // A role change in Admin: the same token, the next call.
        handler.setPermissions(USER.id, [{ name: "cms.*" }]);
        const allowed = await handler.callTool(accessToken, "listContentModels");
        expect(allowed.result.isError).toBeUndefined();
        expect(Array.isArray(JSON.parse(allowed.result.content[0].text))).toBe(true);
    });

    it("stops working on the next call once the login is revoked", async () => {
        const handler = createMcpTestHandler();
        const { accessToken, refreshToken, clientId } = await handler.connect();
        handler.setPermissions(USER.id, [{ name: "*" }]);

        const before = await handler.callTool(accessToken, "getCurrentSession");
        expect(before.result.isError).toBeUndefined();

        const revoked = await handler.postForm("/oauth/revoke", {
            client_id: clientId,
            token: refreshToken
        });
        expect(revoked.statusCode).toBe(200);

        const after = await handler.mcp(
            { jsonrpc: "2.0", id: 9, method: "tools/list" },
            accessToken
        );
        expect(after.statusCode).toBe(401);
        expect(after.headers!["www-authenticate"]).toContain("revoked or has expired");
    });

    it("answers GET and DELETE with 405: there is no event stream and no session", async () => {
        const handler = createMcpTestHandler();

        for (const method of ["GET", "DELETE"]) {
            const response = await handler.request({ method, path: "/mcp" });
            expect(response.statusCode, method).toBe(405);
            expect(response.headers!.allow).toBe("POST");
        }
    });
});
