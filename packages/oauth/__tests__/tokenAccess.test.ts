import { describe, expect, it } from "vitest";
import type { Container } from "@webiny/di";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { CreateTenantUseCase } from "@webiny/api-core/features/tenancy/CreateTenant/index.js";
import { UpdateTenantUseCase } from "@webiny/api-core/features/tenancy/UpdateTenant/index.js";
import { ResolveIdentityTenantsUseCase } from "@webiny/api-core/features/security/ResolveIdentityTenants/index.js";
import { Result } from "@webiny/feature/api";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";
import { authHeaders, createOAuthClient } from "./helpers/oauthClient.js";

const USER = {
    id: "user-1",
    type: "admin",
    displayName: "Jane Doe",
    profile: { email: "jane@example.com" }
};

/** What the request's identity may do: its permissions, as every authorization check reads them. */
class MyPermissionsSchemaImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("oauth-tests/MyPermissions");

    async execute(builder: GraphQLSchemaFactory.SchemaBuilder) {
        builder.addTypeDefs(/* GraphQL */ `
            type OAuthTestIdentity {
                id: ID!
                type: String!
                permissions: [JSON!]!
            }

            extend type Query {
                me: OAuthTestIdentity
            }
        `);
        builder.addResolver({
            path: "Query.me",
            dependencies: [IdentityContext],
            resolver: (identityContext: IdentityContext.Interface) => async () => {
                const identity = identityContext.getIdentity();
                if (identity.isAnonymous()) {
                    return null;
                }
                const permissions = await identityContext.listPermissions();
                return {
                    id: identity.id,
                    type: identity.type,
                    // The `aacl` marker is on every list; it isn't something the user was given.
                    permissions: permissions.filter(permission => permission.name !== "aacl")
                };
            }
        });
        return builder;
    }
}

const MyPermissionsSchema = GraphQLSchemaFactory.createImplementation({
    implementation: MyPermissionsSchemaImpl,
    dependencies: []
});

const ME = /* GraphQL */ `
    query Me {
        me {
            id
            type
            permissions
        }
    }
`;

// The tenants the user has a user record in: the ones the consent screen offers besides the current.
const USER_TENANTS = [
    { id: "acme", name: "Acme" },
    { id: "root", name: "Root" }
];

const setup = () => {
    const handler = createOAuthTestHandler({
        identity: USER,
        setup: (container: Container) => {
            container.register(MyPermissionsSchema);
            container.registerInstance(ResolveIdentityTenantsUseCase, {
                execute: async () => Result.ok(USER_TENANTS)
            });
        }
    });
    const client = createOAuthClient(handler);

    const login = async (tenant = "root", tenants: string[] = [tenant]) => {
        handler.signIn(USER);
        const tokens = await client.login(tenant, tenants);
        handler.signIn(null);
        return tokens;
    };

    return { handler, client, login };
};

describe("What an OAuth token can do", () => {
    it("acts as the user with exactly the user's permissions, as they are now", async () => {
        const { handler, client, login } = setup();
        const tokens = await login();

        const editor = [{ name: "cms.contentEntry", rwd: "r" }];
        handler.setPermissions(USER.id, editor);
        const before = await client.graphql(ME, {}, authHeaders(tokens.access_token));
        expect(before.body.data.me).toEqual({ id: "user-1", type: "admin", permissions: editor });

        // A role change in Admin: the same token, the next request.
        const publisher = [{ name: "cms.contentEntry", rwd: "rwd", pw: "p" }];
        handler.setPermissions(USER.id, publisher);
        const after = await client.graphql(ME, {}, authHeaders(tokens.access_token));
        expect(after.body.data.me.permissions).toEqual(publisher);

        // Every role removed: the token can do nothing.
        handler.setPermissions(USER.id, []);
        const none = await client.graphql(ME, {}, authHeaders(tokens.access_token));
        expect(none.body.data.me.permissions).toEqual([]);
    });

    it("works in every tenant it was granted for, and in no other", async () => {
        const { handler, client, login } = setup();
        const root = await handler.getRootContainer();
        for (const [id, name] of [
            ["acme", "Acme"],
            ["beta", "Beta"]
        ]) {
            const created = await root.resolve(CreateTenantUseCase).execute({
                id,
                name,
                description: "",
                tags: [],
                parent: "root"
            });
            expect(created.isOk()).toBe(true);
            // A new tenant starts disabled.
            const enabled = await root
                .resolve(UpdateTenantUseCase)
                .execute(id, { status: "enabled" });
            expect(enabled.isOk()).toBe(true);
        }

        const tokens = await login("root", ["root", "acme"]);
        expect(tokens.tenants).toEqual(["root", "acme"]);
        handler.setPermissions(USER.id, [{ name: "*" }]);

        for (const tenant of ["root", "acme"]) {
            const session = await client.whoami(tokens.access_token, tenant);
            const data = session.body.data.oauth.getCurrentSession.data;
            expect(data.tenant).toEqual({ id: tenant });
            expect(data.tenants).toEqual([
                { id: "root", name: "Root" },
                { id: "acme", name: "Acme" }
            ]);
        }

        const inBeta = await client.whoami(tokens.access_token, "beta");
        expect(inBeta.statusCode).toBe(401);
        expect(inBeta.rejection).toContain(`doesn't cover tenant "beta"`);
        expect(inBeta.rejection).toContain("root, acme");
    });

    it("refuses an approval for no tenant, or for a tenant the user can't use", async () => {
        const { handler, client } = setup();
        handler.signIn(USER);

        const none = await client.startLogin();
        const forNone = await client.approve(none.requestId, "root", []);
        expect(forNone.error.code).toBe("OAuth/Tenant/NoneSelected");

        const elsewhere = await client.startLogin();
        const forOther = await client.approve(elsewhere.requestId, "root", ["root", "beta"]);
        expect(forOther.error).toMatchObject({ code: "OAuth/Tenant/NoAccess" });
        expect(forOther.error.message).toContain('"beta"');
    });

    it("rejects a token that isn't signed by Webiny", async () => {
        const { client, login, handler } = setup();
        const tokens = await login();
        handler.setPermissions(USER.id, [{ name: "*" }]);

        const [header, payload] = tokens.access_token.split(".");
        const forged = `${header}.${payload}.${"A".repeat(86)}`;

        const response = await client.whoami(forged);
        expect(response.statusCode).toBe(401);
    });
});
