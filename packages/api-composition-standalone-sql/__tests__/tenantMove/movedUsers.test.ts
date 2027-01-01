import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { Extension as TenantManagerExtension } from "@webiny/tenant-manager/api/Extension.js";
import { MoveDriver } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/MoveDriver.js";
import { moveActions } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/moveProbe.js";
import { PG_A } from "../signIn/startSignInServer.js";
import { PG_B } from "../signIn/startSignInServer.js";
import { SignInServer } from "../signIn/startSignInServer.js";
import { askForDataSync } from "./askForDataSync.js";

const INVALID = "SelfHostedAuth/Credentials/Invalid";

const tenantManager = createRegisterExtensionPlugin(({ container }) => {
    TenantManagerExtension.register(container);
});

/* Root on one Postgres, tenants on two others, and tasks that run in the server's own process. */
describe("the users of a tenant that root moves to another storage", () => {
    let app: SignInServer;
    let driver: MoveDriver;

    beforeAll(async () => {
        app = await SignInServer.start([tenantManager], moveActions);
        driver = new MoveDriver((query, variables) => {
            return app.send(query, variables, { token: app.adminToken });
        });
    });

    afterAll(async () => {
        await app.close();
    });

    /* Until the tenant is switched and the first round has carried over what was changed meanwhile. */
    const move = async (tenant: string, storage: string): Promise<void> => {
        const { data, error } = await driver.move(tenant, storage);
        expect(error).toBeNull();
        await expect
            .poll(async () => (await driver.findMove(tenant)).roundCount, { timeout: 15_000 })
            .toBe(1);
        expect(await driver.findMove(tenant)).toMatchObject({
            id: data.id,
            status: "running",
            conflicts: { count: 0 }
        });
    };

    /* What the task does once nothing can write to the old storage any more. */
    const finishMove = async (tenant: string): Promise<void> => {
        vi.setSystemTime(Date.now() + 17 * 60_000);
        try {
            await driver.run("runMove", { tenant: "root", id: tenant });
        } finally {
            vi.useRealTimers();
        }
        expect((await driver.findMove(tenant)).status).toBe("finished");
    };

    it("sign in with their password there, and the one they left behind is worth nothing", async () => {
        await driver.createTenant("moving", PG_A);
        const { id } = await app.createUser("moving", "ann@example.com");
        await move("moving", PG_B);

        const { token } = await app.signIn("ann@example.com", "first-password");
        expect((await app.enter(token!)).tenants).toEqual(["moving"]);
        expect(await app.enter(token!, "moving")).toMatchObject({ isLoggedIn: true });

        const update = `mutation Update($id: ID!, $data: AdminUsersUpdateInput!) {
            adminUsers { updateUser(id: $id, data: $data) { error { code } } }
        }`;
        const changes = { id, data: { password: "second-password" } };
        const options = { token: app.adminToken, tenant: "moving" };
        expect((await app.send(update, changes, options)).adminUsers.updateUser.error).toBeNull();

        expect((await app.signIn("ann@example.com", "first-password")).code).toBe(INVALID);
        expect((await app.signIn("ann@example.com", "second-password")).token).toBeTruthy();
        expect(await app.loginsOn(PG_A)).toContain("ann@example.com");
    });

    it("are no longer in the tenant once they're removed from it", async () => {
        await driver.createTenant("shrinking", PG_A);
        const person = { id: "leaving", email: "leaving@example.com" };
        await app.run("addUser", { tenant: "shrinking", ...person });
        const token = await app.nativeToken(person.id);
        await move("shrinking", PG_B);
        expect((await app.enter(token)).tenants).toEqual(["shrinking"]);

        await app.run("removeUser", { tenant: "shrinking", ...person });

        await app.forgetMaps();
        expect((await app.enter(token)).code).toBe("Security/Identity/NotAuthorized");
    });

    it("are found there when root's maps didn't have them before the move", async () => {
        await driver.createTenant("old", PG_A);
        await driver.createTenant("elsewhere", PG_B);
        const old = { id: "old-user", email: "old-user@example.com", password: "old-password" };
        await app.run("storeOldLogin", { tenant: "old", ...old });
        await app.forgetMaps();
        // The storage it moves to is finished, and the one it moves from isn't.
        await app.run("markLoginsIndexed", { tenant: "root", storage: PG_B });
        await app.run("markUserAsked", { tenant: "root", id: old.id, storage: PG_B });

        await move("old", PG_B);

        const { token } = await app.signIn(old.email, old.password);
        expect((await app.enter(token!)).tenants).toEqual(["old"]);
    });

    it("are told that their latest changes are still arriving, but only once they're signed in", async () => {
        await driver.createTenant("told", PG_A);
        await app.createUser("told", "told@example.com");
        const { token } = await app.signIn("told@example.com", "first-password");
        const ask = (options: { token?: string }) => {
            return askForDataSync(query => app.send(query, {}, { ...options, tenant: "told" }));
        };
        expect(await ask({ token })).toEqual({ isPossible: true, sync: null, code: undefined });

        await move("told", PG_B);

        const { id } = await driver.findMove("told");
        expect((await ask({ token })).sync).toEqual({ id, status: "running" });
        expect(await ask({})).toEqual({
            isPossible: false,
            sync: null,
            code: "Security/Identity/NotAuthorized"
        });
        await finishMove("told");
        expect((await ask({ token })).sync).toEqual({ id, status: "finished" });
    });

    it("can be moved back, with what changed meanwhile", async () => {
        await driver.createTenant("returning", PG_A);
        await app.createUser("returning", "first@example.com");
        await move("returning", PG_B);
        expect((await driver.move("returning", PG_A)).error.code).toBe(
            "TenantManager/TenantMove/Running"
        );
        await finishMove("returning");
        await app.createUser("returning", "second@example.com");

        await move("returning", PG_A);

        for (const email of ["first@example.com", "second@example.com"]) {
            const { token } = await app.signIn(email, "first-password");
            expect(await app.enter(token!, "returning")).toMatchObject({ isLoggedIn: true });
        }
    });

    it("stay where they are when the copy fails, which changes nothing on the target", async () => {
        await driver.createTenant("doubled", PG_A);
        await driver.createTenant("neighbour", PG_B);
        const email = "same@example.com";
        await app.run("storeOldLogin", {
            tenant: "neighbour",
            id: "there",
            email,
            password: "their-password"
        });
        await app.run("storeOldLogin", {
            tenant: "doubled",
            id: "here",
            email,
            password: "own-password"
        });
        const users = () => app.server.connections[PG_B]("webiny_core_admin_users").select("id");
        const before = await users();

        await driver.move("doubled", PG_B);
        await expect
            .poll(async () => (await driver.findMove("doubled")).status, { timeout: 15_000 })
            .toBe("failed");

        const { switchedOn, error } = await driver.findMove("doubled");
        expect(error.code).toBe("Tenancy/TenantCopy/Conflicts");
        expect(error.message).toContain(email);
        expect(await users()).toEqual(before);
        expect(switchedOn).toBeNull();
        expect(await driver.getEntryStorage("doubled")).toBe(PG_A);
    });
});
