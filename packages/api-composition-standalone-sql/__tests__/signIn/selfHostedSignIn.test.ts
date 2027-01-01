import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { admin } from "../installAndLogIn.js";
import { PG_A } from "./startSignInServer.js";
import { PG_B } from "./startSignInServer.js";
import { SignInServer } from "./startSignInServer.js";

const REQUEST_RESET = `mutation Request($email: String!) {
    selfHostedAuthRequestPasswordReset(email: $email) { data error { code } }
}`;
const RESET = `mutation Reset($email: String!, $code: String!, $password: String!) {
    selfHostedAuthResetPassword(email: $email, code: $code, password: $password) {
        data
        error { code }
    }
}`;
const TAKEN = "SelfHostedAuth/Account/AlreadyExists";
const INVALID = "SelfHostedAuth/Credentials/Invalid";

/* Each test has tenants and emails of its own. */
describe("self-hosted sign-in with tenants on several storages", () => {
    let app: SignInServer;

    beforeAll(async () => {
        app = await SignInServer.start();
    });

    afterAll(async () => {
        await app.close();
    });

    it("signs a user of a tenant on another storage in, without a chosen tenant", async () => {
        await app.createTenant("sign-in", PG_A);
        expect((await app.createUser("sign-in", "ann@example.com")).code).toBeUndefined();

        const { token } = await app.signIn("Ann@Example.com", "first-password");

        expect(await app.enter(token!)).toMatchObject({ isLoggedIn: false, tenants: ["sign-in"] });
        expect(await app.enter(token!, "sign-in")).toMatchObject({ isLoggedIn: true });
        expect((await app.signIn("ann@example.com", "wrong-password")).code).toBe(INVALID);

        // Also when the last tenant used in the browser is on yet another storage.
        await app.createTenant("sign-in-elsewhere", PG_B);
        const again = await app.signIn("ann@example.com", "first-password", "sign-in-elsewhere");
        expect(again.token).toBeTruthy();
        const root = await app.signIn(admin.email, admin.password, "sign-in-elsewhere");
        expect(root.token).toBeTruthy();
    });

    it("writes only ids and a hashed email to root's database", async () => {
        await app.createTenant("private", PG_A);
        const { id } = await app.createUser("private", "secret.person@example.com");
        await app.signIn("secret.person@example.com", "first-password");

        const root = app.server.connections.default;
        expect(await app.loginsOn("default")).not.toContain("secret.person@example.com");
        expect(await root("webiny_core_admin_users").where({ id: id! })).toEqual([]);
        const values = await root("webiny_core_key_value").select();
        const stored = JSON.stringify(values);
        expect(stored).toContain(id!);
        expect(stored).not.toMatch(/secret\.person/i);
    });

    it.each(["root", "reset"])(
        "resets a password asked for in the scope of %s, with the code in root's database",
        async askedIn => {
            if (askedIn === "root") {
                await app.createTenant("reset", PG_A);
            }
            const email = `reset-in-${askedIn}@example.com`;
            await app.createUser("reset", email);

            const options = { tenant: askedIn };
            const asked = await app.send(REQUEST_RESET, { email }, options);
            expect(asked.selfHostedAuthRequestPasswordReset.data).toBe(true);
            await vi.waitFor(() => expect(app.codes[email]).toBeTruthy(), { timeout: 10_000 });
            const codesOn = (storage: string) => {
                const table = "webiny_self_hosted_password_reset_codes";
                return app.server.connections[storage](table).where({ email });
            };
            expect(await codesOn("default")).toHaveLength(1);
            expect(await codesOn(PG_A)).toEqual([]);

            // The code is typed in another browser, where nobody has used a tenant yet.
            const input = { email, code: app.codes[email], password: "second-password" };
            const reset = await app.send(RESET, input);
            expect(reset.selfHostedAuthResetPassword).toEqual({ data: true, error: null });

            expect((await app.signIn(email, "first-password")).code).toBe(INVALID);
            expect((await app.signIn(email, "second-password")).token).toBeTruthy();
            expect(await app.loginsOn("default")).not.toContain(email);
        }
    );

    it("refuses an email that a tenant on another storage uses, until it's free again", async () => {
        await app.createTenant("first", PG_A);
        await app.createTenant("second", PG_B);
        const { id } = await app.createUser("first", "shared@example.com");

        expect((await app.createUser("second", "SHARED@example.com")).code).toBe(TAKEN);
        expect((await app.createUser("second", admin.email)).code).toBe(TAKEN);
        expect((await app.createUser("root", "shared@example.com")).code).toBe(TAKEN);

        await app.deleteUser("first", id!);
        expect((await app.signIn("shared@example.com", "first-password")).code).toBe(INVALID);
        const { code } = await app.createUser("second", "shared@example.com", "second-password");
        expect(code).toBeUndefined();
        const { token } = await app.signIn("shared@example.com", "second-password");
        expect((await app.enter(token!)).tenants).toEqual(["second"]);
    });

    it("gives an email to one tenant when two on different storages create it at once", async () => {
        await app.createTenant("racer-a", PG_A);
        await app.createTenant("racer-b", PG_B);

        const results = await Promise.all(
            ["racer-a", "racer-b"].map(tenant => app.createUser(tenant, "race@example.com"))
        );

        expect(results.map(result => result.code).sort()).toEqual([TAKEN, undefined]);
        const winner = results[0].code ? "racer-b" : "racer-a";
        const { token } = await app.signIn("race@example.com", "first-password");
        expect((await app.enter(token!)).tenants).toEqual([winner]);
    });

    it("signs users in with the login on the storage their tenant moved to", async () => {
        await app.createTenant("moved", PG_A);
        const { id } = await app.createUser("moved", "mover@example.com");
        await app.run("copy", { tenant: "moved", source: PG_A, target: PG_B });
        await app.run("setTenant", { tenant: "moved", settings: { storage: PG_B } });

        const { token } = await app.signIn("mover@example.com", "first-password");
        expect((await app.enter(token!)).tenants).toEqual(["moved"]);
        expect(await app.enter(token!, "moved")).toMatchObject({ isLoggedIn: true });

        // Changed only where the tenant runs now, so the password it left behind is worth nothing.
        const update = `mutation Update($id: ID!, $data: AdminUsersUpdateInput!) {
            adminUsers { updateUser(id: $id, data: $data) { error { code } } }
        }`;
        const changes = { id, data: { password: "second-password" } };
        const options = { token: app.adminToken, tenant: "moved" };
        expect((await app.send(update, changes, options)).adminUsers.updateUser.error).toBeNull();
        expect((await app.signIn("mover@example.com", "first-password")).code).toBe(INVALID);
        expect((await app.signIn("mover@example.com", "second-password")).token).toBeTruthy();

        // The user is gone, but the old storage still has the login.
        await app.deleteUser("moved", id!);
        expect((await app.signIn("mover@example.com", "first-password")).code).toBe(INVALID);
        expect(await app.loginsOn(PG_A)).toContain("mover@example.com");

        await app.createTenant("newcomer", PG_A);
        const created = await app.createUser("newcomer", "mover@example.com", "third-password");
        expect(created.code).toBeUndefined();
        const newcomer = await app.signIn("mover@example.com", "third-password");
        expect((await app.enter(newcomer.token!)).tenants).toEqual(["newcomer"]);
    });

    it("copies a tenant to a storage where a moved tenant left the same email", async () => {
        await app.createTenant("leaver", PG_A);
        const { id } = await app.createUser("leaver", "left@example.com");
        await app.run("copy", { tenant: "leaver", source: PG_A, target: PG_B });
        await app.run("setTenant", { tenant: "leaver", settings: { storage: PG_B } });
        await app.deleteUser("leaver", id!);

        await app.createTenant("arriver", "default");
        await app.createUser("arriver", "left@example.com", "second-password");
        await app.run("copy", { tenant: "arriver", source: "default", target: PG_A });
        await app.run("setTenant", { tenant: "arriver", settings: { storage: PG_A } });

        expect((await app.signIn("left@example.com", "first-password")).code).toBe(INVALID);
        const { token } = await app.signIn("left@example.com", "second-password");
        expect(await app.enter(token!, "arriver")).toMatchObject({ isLoggedIn: true });
    });

    it("checks the password of a disabled tenant's user, who still can't enter it", async () => {
        await app.createTenant("disabled", PG_A);
        await app.createUser("disabled", "off@example.com");
        await app.run("setTenant", { tenant: "disabled", status: "disabled" });

        const { token } = await app.signIn("off@example.com", "first-password");
        expect((await app.enter(token!)).code).toBe("Security/Identity/NotAuthorized");
    });
});
