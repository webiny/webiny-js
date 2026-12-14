import { describe, expect, it } from "vitest";
import type { Container } from "@webiny/di";
import { CreateTenantUseCase } from "@webiny/api-core/features/tenancy/CreateTenant/index.js";
import { UpdateTenantUseCase } from "@webiny/api-core/features/tenancy/UpdateTenant/index.js";
import { ResolveIdentityTenantsUseCase } from "@webiny/api-core/features/security/ResolveIdentityTenants/index.js";
import { Result } from "@webiny/feature/api";
import { OAuthResource } from "~/api/features/resources/abstractions.js";
import { GrantAfterApproveEventHandler } from "~/api/features/consent/events.js";
import { GrantAfterRevokeEventHandler } from "~/api/features/revocation/events.js";
import { GrantAfterTenantRemoveEventHandler } from "~/api/features/revocation/events.js";
import { TEST_API_URL, createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";
import { authHeaders, createOAuthClient } from "./helpers/oauthClient.js";

const JANE = {
    id: "user-jane",
    type: "admin",
    displayName: "Jane Doe",
    profile: { email: "jane@example.com" }
};

const BOB = {
    id: "user-bob",
    type: "admin",
    displayName: "Bob Admin",
    profile: { email: "bob@example.com" }
};

const ERROR_FIELDS = /* GraphQL */ `
    error {
        code
        message
    }
`;

const CONNECTION_FIELDS = /* GraphQL */ `
    id
    clientId
    clientName
    redirectHost
    user {
        id
        displayName
        email
    }
    tenants {
        id
        name
    }
    createdAt
    lastUsedAt
    expiresAt
`;

const LIST_MINE = /* GraphQL */ `
    query {
        oauth {
            listMyConnections {
                data { ${CONNECTION_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const LIST_TENANT = /* GraphQL */ `
    query {
        oauth {
            listTenantConnections {
                data { ${CONNECTION_FIELDS} }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const LIST_ENDPOINTS = /* GraphQL */ `
    query {
        oauth {
            listConnectionEndpoints {
                data {
                    name
                    url
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const REVOKE_MINE = /* GraphQL */ `
    mutation ($id: ID!) {
        oauth {
            revokeMyConnection(id: $id) {
                data {
                    id
                    result
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

const REVOKE_TENANT = /* GraphQL */ `
    mutation ($id: ID!) {
        oauth {
            revokeTenantConnection(id: $id) {
                data {
                    id
                    result
                }
                ${ERROR_FIELDS}
            }
        }
    }
`;

// A feature serving a resource of its own, as the MCP server registers `/mcp`.
class TestResourceImpl implements OAuthResource.Interface {
    readonly path = "/mcp";
    readonly name = "MCP server";
}

const TestResource = OAuthResource.createImplementation({
    implementation: TestResourceImpl,
    dependencies: []
});

interface Published {
    type: string;
    grantId: string;
    reason?: string;
    tenantId?: string;
}

const setup = (options: { resource?: boolean } = {}) => {
    const published: Published[] = [];

    const handler = createOAuthTestHandler({
        identity: JANE,
        setup: (container: Container) => {
            container.registerInstance(ResolveIdentityTenantsUseCase, {
                execute: async () => {
                    return Result.ok([
                        { id: "root", name: "Root" },
                        { id: "acme", name: "Acme" }
                    ]);
                }
            });
            if (options.resource) {
                container.register(TestResource);
            }
            container.registerInstance(GrantAfterApproveEventHandler, {
                handle: async event => {
                    published.push({ type: "approve", grantId: event.payload.grant.id });
                }
            });
            container.registerInstance(GrantAfterRevokeEventHandler, {
                handle: async event => {
                    const { grant, reason } = event.payload;
                    published.push({ type: "revoke", grantId: grant.id, reason });
                }
            });
            container.registerInstance(GrantAfterTenantRemoveEventHandler, {
                handle: async event => {
                    const { grant, reason, tenantId } = event.payload;
                    published.push({ type: "removeTenant", grantId: grant.id, reason, tenantId });
                }
            });
        }
    });
    const client = createOAuthClient(handler);

    const createTenants = async () => {
        const root = await handler.getRootContainer();
        const created = await root.resolve(CreateTenantUseCase).execute({
            id: "acme",
            name: "Acme",
            description: "",
            tags: [],
            parent: "root"
        });
        expect(created.isOk()).toBe(true);
        // A new tenant starts disabled.
        const enabled = await root
            .resolve(UpdateTenantUseCase)
            .execute("acme", { status: "enabled" });
        expect(enabled.isOk()).toBe(true);
    };

    // Jane connects the test app, signed in to Admin; then nobody is signed in, as for a client.
    const connect = async (tenants: string[]) => {
        handler.signIn(JANE);
        const tokens = await client.login(tenants[0], tenants);
        handler.signIn(null);
        handler.setPermissions(JANE.id, [{ name: "*" }]);
        return tokens;
    };

    // As `identity`, signed in to Admin in `tenant`.
    const asAdmin = async (
        identity: typeof JANE,
        query: string,
        variables: Record<string, unknown> = {},
        tenant = "root"
    ) => {
        handler.signIn(identity);
        const response = await client.graphql(query, variables, { "x-tenant": tenant });
        handler.signIn(null);
        return response.body.data.oauth;
    };

    const worksIn = async (accessToken: string, tenant: string) => {
        const session = await client.whoami(accessToken, tenant);
        return session.statusCode === 200;
    };

    return { handler, client, published, createTenants, connect, asAdmin, worksIn };
};

describe("Connected apps", () => {
    it("lists the user's own connections with their tenants, and ends one they revoke", async () => {
        const { client, published, createTenants, connect, asAdmin, worksIn } = setup();
        await createTenants();
        const tokens = await connect(["root", "acme"]);

        const listed = await asAdmin(JANE, LIST_MINE);
        expect(listed.listMyConnections.error).toBe(null);
        expect(listed.listMyConnections.data).toEqual([
            expect.objectContaining({
                clientId: "test-cli",
                clientName: "Test CLI",
                redirectHost: "127.0.0.1:53123",
                user: { id: JANE.id, displayName: "Jane Doe", email: "jane@example.com" },
                tenants: [
                    { id: "root", name: "Root" },
                    { id: "acme", name: "Acme" }
                ],
                // Tokens were issued for it.
                lastUsedAt: expect.any(String)
            })
        ]);

        const [connection] = listed.listMyConnections.data;
        const revoked = await asAdmin(JANE, REVOKE_MINE, { id: connection.id });
        expect(revoked.revokeMyConnection).toEqual({
            data: { id: connection.id, result: "revoked" },
            error: null
        });

        // Its next request is refused in every tenant, and it can't refresh.
        expect(await worksIn(tokens.access_token, "root")).toBe(false);
        expect(await worksIn(tokens.access_token, "acme")).toBe(false);
        expect((await client.refresh(tokens.refresh_token)).body.error).toBe("invalid_grant");
        expect((await asAdmin(JANE, LIST_MINE)).listMyConnections.data).toEqual([]);

        expect(published).toEqual([
            { type: "approve", grantId: connection.id },
            { type: "revoke", grantId: connection.id, reason: "user" }
        ]);
    });

    it("neither shows nor revokes another user's connection", async () => {
        const { connect, asAdmin, worksIn } = setup();
        const tokens = await connect(["root"]);
        const [connection] = (await asAdmin(JANE, LIST_MINE)).listMyConnections.data;

        expect((await asAdmin(BOB, LIST_MINE)).listMyConnections.data).toEqual([]);

        const revoked = await asAdmin(BOB, REVOKE_MINE, { id: connection.id });
        expect(revoked.revokeMyConnection.error.code).toBe("OAuth/Connection/NotFound");
        expect(await worksIn(tokens.access_token, "root")).toBe(true);
    });

    it("isn't listed or revoked with an OAuth token: only a person in Admin manages connections", async () => {
        const { client, connect } = setup();
        const tokens = await connect(["root"]);

        const listed = await client.graphql(LIST_MINE, {}, authHeaders(tokens.access_token));
        expect(listed.body.data.oauth.listMyConnections.error.code).toBe("OAuth/Client/NotAllowed");
    });

    it("lets a tenant's admin take only their tenant off a connection, and ends it with its last tenant", async () => {
        const { handler, published, createTenants, connect, asAdmin, worksIn } = setup();
        await createTenants();
        const tokens = await connect(["root", "acme"]);
        handler.setSignedInPermissions([{ name: "oauth.connection", rwd: "rwd" }]);

        const inAcme = await asAdmin(BOB, LIST_TENANT, {}, "acme");
        expect(inAcme.listTenantConnections.data).toEqual([
            expect.objectContaining({
                user: { id: JANE.id, displayName: "Jane Doe", email: "jane@example.com" }
            })
        ]);
        const [connection] = inAcme.listTenantConnections.data;

        const removed = await asAdmin(BOB, REVOKE_TENANT, { id: connection.id }, "acme");
        expect(removed.revokeTenantConnection).toEqual({
            data: { id: connection.id, result: "removed" },
            error: null
        });

        // Gone from Acme, still working in Root.
        expect(await worksIn(tokens.access_token, "acme")).toBe(false);
        expect(await worksIn(tokens.access_token, "root")).toBe(true);
        expect((await asAdmin(BOB, LIST_TENANT, {}, "acme")).listTenantConnections.data).toEqual(
            []
        );
        // Acme's admin can't reach it any more.
        const again = await asAdmin(BOB, REVOKE_TENANT, { id: connection.id }, "acme");
        expect(again.revokeTenantConnection.error.code).toBe("OAuth/Connection/NotFound");

        // Root was its last tenant: revoking there ends it.
        const ended = await asAdmin(BOB, REVOKE_TENANT, { id: connection.id }, "root");
        expect(ended.revokeTenantConnection.data.result).toBe("revoked");
        expect(await worksIn(tokens.access_token, "root")).toBe(false);

        expect(published.slice(1)).toEqual([
            { type: "removeTenant", grantId: connection.id, reason: "admin", tenantId: "acme" },
            { type: "revoke", grantId: connection.id, reason: "admin" }
        ]);
    });

    it("refuses the tenant's connections without the oauth.connection permission", async () => {
        const { handler, connect, asAdmin, worksIn } = setup();
        const tokens = await connect(["root"]);
        const [connection] = (await asAdmin(JANE, LIST_MINE)).listMyConnections.data;

        handler.setSignedInPermissions([{ name: "cms.*" }]);
        const listed = await asAdmin(BOB, LIST_TENANT);
        expect(listed.listTenantConnections.error.code).toBe("OAuth/Connection/NotAuthorized");

        const revoked = await asAdmin(BOB, REVOKE_TENANT, { id: connection.id });
        expect(revoked.revokeTenantConnection.error.code).toBe("OAuth/Connection/NotAuthorized");
        expect(await worksIn(tokens.access_token, "root")).toBe(true);

        // Read-only: may look, may not revoke.
        handler.setSignedInPermissions([{ name: "oauth.connection", rwd: "r" }]);
        expect((await asAdmin(BOB, LIST_TENANT)).listTenantConnections.data).toHaveLength(1);
        const readOnly = await asAdmin(BOB, REVOKE_TENANT, { id: connection.id });
        expect(readOnly.revokeTenantConnection.error.code).toBe("OAuth/Connection/NotAuthorized");
    });

    it("lists the addresses apps connect to, such as the MCP server's, only when one is registered", async () => {
        const withMcp = setup({ resource: true });
        const listed = await withMcp.asAdmin(JANE, LIST_ENDPOINTS);
        expect(listed.listConnectionEndpoints).toEqual({
            data: [{ name: "MCP server", url: `${TEST_API_URL}/mcp` }],
            error: null
        });

        const withoutMcp = setup();
        const none = await withoutMcp.asAdmin(JANE, LIST_ENDPOINTS);
        expect(none.listConnectionEndpoints).toEqual({ data: [], error: null });
    });
});
