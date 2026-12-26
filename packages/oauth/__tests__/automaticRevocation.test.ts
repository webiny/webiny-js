import { describe, expect, it } from "vitest";
import type { Container } from "@webiny/di";
import { CreateTenantUseCase } from "@webiny/api-core/features/tenancy/CreateTenant/index.js";
import { UpdateTenantUseCase } from "@webiny/api-core/features/tenancy/UpdateTenant/index.js";
import { DeleteTenantUseCase } from "@webiny/api-core/features/tenancy/DeleteTenant/index.js";
import { ResolveIdentityTenantsUseCase } from "@webiny/api-core/features/security/ResolveIdentityTenants/index.js";
import { EventPublisher } from "@webiny/api-core/features/eventPublisher/index.js";
import { UserAfterDeleteEvent } from "@webiny/api-core/features/users/DeleteUser/events.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import { Result } from "@webiny/feature/api";
import { GetGrantUseCase } from "~/api/features/grants/getGrant/index.js";
import { createOAuthTestHandler } from "./helpers/createOAuthTestHandler.js";
import { createOAuthClient } from "./helpers/oauthClient.js";

const JANE = { id: "user-jane", type: "admin", displayName: "Jane Doe" };
const BOB = { id: "user-bob", type: "admin", displayName: "Bob Doe" };

const setup = async () => {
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
        }
    });
    const client = createOAuthClient(handler);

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
    await root.resolve(UpdateTenantUseCase).execute("acme", { status: "enabled" });

    // `user` connects the test app for `tenants`; returns the connection's id.
    const connect = async (user: typeof JANE, tenants: string[]) => {
        handler.signIn(user);
        const tokens = await client.login(tenants[0], tenants);
        handler.signIn(null);
        handler.setPermissions(user.id, [{ name: "*" }]);
        const session = await client.whoami(tokens.access_token, tenants[0]);
        return session.body.data.oauth.getCurrentSession.data.grant.id as string;
    };

    // The connection as stored: its tenants and status.
    const stored = async (id: string) => {
        const grant = await root.resolve(GetGrantUseCase).execute(id);
        expect(grant.isOk()).toBe(true);
        const value = grant.isOk() ? grant.value : null;
        return { tenants: value?.tenants.toArray(), status: value?.status };
    };

    return { handler, root, connect, stored };
};

const adminUser = (id: string, tenant: string): AdminUser => {
    return {
        id,
        tenant,
        email: `${id}@example.com`,
        displayName: id,
        createdOn: new Date().toISOString(),
        createdBy: null
    } as AdminUser;
};

describe("Connections follow what they rely on", () => {
    it("takes a disabled tenant off every connection, ending one that covered only it", async () => {
        const { root, connect, stored } = await setup();
        const both = await connect(JANE, ["root", "acme"]);
        const acmeOnly = await connect(BOB, ["acme"]);
        const rootOnly = await connect(BOB, ["root"]);

        const disabled = await root
            .resolve(UpdateTenantUseCase)
            .execute("acme", { status: "disabled" });
        expect(disabled.isOk()).toBe(true);

        expect(await stored(both)).toEqual({ tenants: ["root"], status: "active" });
        expect(await stored(acmeOnly)).toEqual({ tenants: ["acme"], status: "revoked" });
        expect(await stored(rootOnly)).toEqual({ tenants: ["root"], status: "active" });
    });

    it("takes a deleted tenant off every connection, ending one that covered only it", async () => {
        const { root, connect, stored } = await setup();
        const both = await connect(JANE, ["root", "acme"]);
        const acmeOnly = await connect(BOB, ["acme"]);

        expect(await root.resolve(DeleteTenantUseCase).execute("acme")).toBe(true);

        expect(await stored(both)).toEqual({ tenants: ["root"], status: "active" });
        expect(await stored(acmeOnly)).toMatchObject({ status: "revoked" });
    });

    it("takes the tenant of a deleted user off that user's connections only", async () => {
        const { handler, connect, stored } = await setup();
        const janesBoth = await connect(JANE, ["root", "acme"]);
        const janesAcme = await connect(JANE, ["acme"]);
        const bobsAcme = await connect(BOB, ["acme"]);

        // Jane's user record in Acme is deleted: published in Acme, where it lived.
        await handler.withTenant("acme", scope => {
            const event = new UserAfterDeleteEvent({ user: adminUser(JANE.id, "acme") });
            return scope.resolve(EventPublisher).publish(event);
        });

        expect(await stored(janesBoth)).toEqual({ tenants: ["root"], status: "active" });
        expect(await stored(janesAcme)).toMatchObject({ status: "revoked" });
        expect(await stored(bobsAcme)).toEqual({ tenants: ["acme"], status: "active" });
    });
});
