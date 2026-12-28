import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { Extension as TenantManagerExtension } from "@webiny/tenant-manager/api/Extension.js";
import { MoveDriver } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/MoveDriver.js";
import { createMultiStorageServer } from "../createMultiStorageServer.js";
import type { MultiStorageServer } from "../createMultiStorageServer.js";
import { installAndLogIn } from "../installAndLogIn.js";
import { LOGIN } from "../installAndLogIn.js";

const PG = "pg-1";
const RETIRED = "retired-pg";
const DOWN = "down-pg";
const NOT_AUTHORIZED = "Security/Identity/NotAuthorized";
const NOT_TARGET = "TenantManager/Storage/NotMoveTarget";

const tenantManager = createRegisterExtensionPlugin(({ container }) => {
    TenantManagerExtension.register(container);
});

/* With the real permissions, and root on SQLite, which tenants can't be moved to. */
describe("what root can't move, and who can't", () => {
    let server: MultiStorageServer;
    let token: string;
    let driver: MoveDriver;

    const driverAs = (token: string, tenant = "root") => {
        return new MoveDriver(async (query, variables) => {
            const { body } = await server.graphql(query, variables, { token, tenant });
            expect(body.errors).toBeUndefined();
            return body.data;
        });
    };

    beforeEach(async () => {
        server = await createMultiStorageServer({
            defaultStorage: "sqlite",
            extraStorages: [PG, RETIRED, DOWN],
            retired: [RETIRED],
            extensions: [tenantManager]
        });
        token = await installAndLogIn(server);
        driver = driverAs(token);
        await driver.createTenant("client", PG);
        await server.connections[DOWN].destroy();
    });

    afterEach(async () => {
        await server.close();
    });

    it("doesn't copy to a storage that can't take the tenant, and says why", async () => {
        const refusals = {
            nope: 'Storage "nope" is not configured!',
            default: "the main storage isn't one",
            [RETIRED]: "is retired",
            [PG]: `is already on storage "${PG}"`,
            [DOWN]: "not reachable"
        };
        for (const [storage, message] of Object.entries(refusals)) {
            const { data, error } = await driver.copy("client", storage);
            expect(data).toBeNull();
            expect(error.code).toBe(NOT_TARGET);
            expect(error.message).toContain(message);
        }
        expect(await driver.getCopy("client")).toBeUndefined();
    });

    it("doesn't copy a tenant that is on SQLite, and says why", async () => {
        await driver.createTenant("local", "default");

        const { data, error } = await driver.copy("local", PG);

        expect(data).toBeNull();
        expect(error.code).toBe("TenantManager/Tenant/NotMovable");
        expect(error.message).toContain("tenants can't be moved from SQLite");
        expect(await driver.getCopy("local")).toBeUndefined();
    });

    it("doesn't copy root, or a tenant that isn't installed or doesn't exist", async () => {
        const create = `mutation {
            tenantManager { createTenant(input: { id: "draft", name: "Draft" }) { data } }
        }`;
        await server.graphql(create, {}, { token });

        const codes: string[] = [];
        for (const tenant of ["root", "draft", "nobody"]) {
            codes.push((await driver.copy(tenant, PG)).error.code);
        }

        expect(codes).toEqual([
            "TenantManager/Tenant/NotMovable",
            "TenantManager/Tenant/NotMovable",
            "TenantManager/Tenant/NotFound"
        ]);
    });

    it("lets nobody but root's admins copy, switch or see copies", async () => {
        const createUser = `mutation Create($data: AdminUsersCreateInput!) {
            adminUsers { createUser(data: $data) { data { id } error { message } } }
        }`;
        const roles = await server.graphql(
            "{ security { listRoles { data { id slug } } } }",
            {},
            { token, tenant: "client" }
        );
        const fullAccess = roles.body.data.security.listRoles.data.find(
            (role: { slug: string }) => role.slug === "full-access"
        );
        const login = { email: "client-admin@example.com", password: "client-password" };
        const data = { ...login, firstName: "Client", lastName: "Admin", roles: [fullAccess.id] };
        const created = await server.graphql(createUser, { data }, { token, tenant: "client" });
        expect(created.body.data.adminUsers.createUser.error).toBeNull();
        const signedIn = await server.graphql(LOGIN, login);
        const clientToken = signedIn.body.data.selfHostedAuthLogin.data.token;

        const asClient = [driverAs(clientToken), driverAs(clientToken, "client")];
        // Root's admin has full access in the client too, but only root moves tenants.
        for (const caller of [...asClient, driverAs(token, "client"), driverAs("")]) {
            expect((await caller.copy("client", PG)).error.code).toBe(NOT_AUTHORIZED);
            expect((await caller.switch("client", "any")).error.code).toBe(NOT_AUTHORIZED);
            expect((await caller.listCopies(["client"])).error.code).toBe(NOT_AUTHORIZED);
        }
        expect((await driver.listCopies(["client"])).error).toBeNull();
    });
});
