import { describe, expect, it } from "vitest";
import type { Container } from "@webiny/di";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { CreateTenantUseCase } from "@webiny/api-core/features/tenancy/CreateTenant/index.js";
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

const setup = () => {
    const handler = createOAuthTestHandler({
        identity: USER,
        setup: (container: Container) => {
            container.register(MyPermissionsSchema);
        }
    });
    const client = createOAuthClient(handler);

    const login = async (tenant = "root") => {
        handler.signIn(USER);
        const tokens = await client.login(tenant);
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

    it("is pinned to the tenant it was granted in", async () => {
        const { handler, client, login } = setup();
        const root = await handler.getRootContainer();
        const created = await root.resolve(CreateTenantUseCase).execute({
            id: "acme",
            name: "Acme",
            description: "",
            tags: [],
            parent: "root"
        });
        expect(created.isOk()).toBe(true);

        const tokens = await login("acme");
        expect(tokens.tenant).toBe("acme");
        handler.setPermissions(USER.id, [{ name: "*" }]);

        const inAcme = await client.whoami(tokens.access_token, "acme");
        expect(inAcme.body.data.oauth.getCurrentSession.data.tenant).toEqual({ id: "acme" });

        const inRoot = await client.whoami(tokens.access_token, "root");
        expect(inRoot.statusCode).toBe(401);
        expect(inRoot.rejection).toContain('granted for tenant "acme"');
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
