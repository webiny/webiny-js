import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { admin } from "../installAndLogIn.js";
import { PG_A } from "./startSignInServer.js";
import { PG_B } from "./startSignInServer.js";
import { SignInServer } from "./startSignInServer.js";

const INVALID = "SelfHostedAuth/Credentials/Invalid";
const NOT_AUTHORIZED = "Security/Identity/NotAuthorized";

/* Logins and users that were stored before root had a map of them, and people with several tenants. */
describe("users in tenants on several storages", () => {
    let app: SignInServer;

    beforeAll(async () => {
        app = await SignInServer.start();
        await app.createTenant("on-a", PG_A);
        await app.createTenant("on-b", PG_B);
        await app.createTenant("on-root", "default");
    });

    afterAll(async () => {
        await app.close();
    });

    beforeEach(async () => {
        await app.forgetMaps();
    });

    const storeOldLogin = (tenant: string, id: string, email: string) => {
        return app.run("storeOldLogin", { tenant, id, email, password: `password of ${id}` });
    };

    it("signs people in right after the upgrade, before all logins are in the map", async () => {
        await storeOldLogin("on-a", "old-ann", "old-ann@example.com");
        await storeOldLogin("on-b", "old-bob", "old-bob@example.com");

        for (const id of ["old-ann", "old-bob"]) {
            const signedIn = await app.signIn(`${id}@example.com`, `password of ${id}`);
            expect(signedIn.token).toBeTruthy();
        }
        expect((await app.signIn(admin.email, admin.password)).token).toBeTruthy();
    });

    it("adds every storage's logins in the background, and then asks the map alone", async () => {
        await storeOldLogin("on-b", "old-cid", "old-cid@example.com");
        await app.signIn("nobody@example.com", "a-password");
        await app.waitForExistingLogins();
        const { databases } = app.server;
        for (const id of [PG_A, PG_B]) {
            databases[id].statements.length = 0;
        }

        expect((await app.signIn("nobody@example.com", "a-password")).code).toBe(INVALID);

        expect(databases[PG_A].statements).toEqual([]);
        expect(databases[PG_B].statements).toEqual([]);
        // The task added it: nobody has signed in with it.
        expect((await app.createUser("on-a", "old-cid@example.com")).code).toBe(
            "SelfHostedAuth/Account/AlreadyExists"
        );
        expect(databases[PG_B].statements).toEqual([]);
    });

    it("keeps an email that two storages already have for the one that could sign in", async () => {
        await storeOldLogin("on-a", "twice-a", "twice@example.com");
        await storeOldLogin("on-root", "twice-root", "twice@example.com");

        expect((await app.signIn("twice@example.com", "password of twice-a")).code).toBe(INVALID);
        const { token } = await app.signIn("twice@example.com", "password of twice-root");
        expect((await app.enter(token!)).tenants).toEqual(["on-root"]);
    });

    it("doesn't copy a tenant over the login of a tenant that has the same email", async () => {
        await app.createTenant("copied", "default");
        await storeOldLogin("copied", "copied-user", "doubled@example.com");
        await storeOldLogin("on-b", "staying-user", "doubled@example.com");
        // Root's map gives the email to the tenant on the default storage.
        await app.signIn("nobody@example.com", "a-password");
        await app.waitForExistingLogins();

        const copy = app.run("copy", { tenant: "copied", source: "default", target: PG_B });

        await expect(copy).rejects.toThrow("doubled@example.com");
        const stored = await app.server.connections[PG_B]("webiny_self_hosted_credentials")
            .where({ email: "doubled@example.com" })
            .pluck("user_id");
        expect(stored).toEqual(["staying-user"]);
    });

    it("signs people in while a tenant has no storage", async () => {
        await app.createTenant("lost", PG_A);
        await app.run("setTenant", { tenant: "lost", settings: { storage: "removed" } });
        await storeOldLogin("on-b", "unaffected", "unaffected@example.com");

        const signedIn = await app.signIn("unaffected@example.com", "password of unaffected");

        expect(signedIn.token).toBeTruthy();
        expect((await app.signIn("nobody@example.com", "a-password")).code).toBe(INVALID);
        expect((await app.createUser("on-a", "after-lost@example.com")).code).toBeUndefined();
        await app.run("setTenant", { tenant: "lost", settings: { storage: PG_A } });
    });

    it("refuses an email of a login that isn't in the map yet", async () => {
        await storeOldLogin("on-b", "early", "early@example.com");

        const { code } = await app.createUser("on-a", "early@example.com");

        expect(code).toBe("SelfHostedAuth/Account/AlreadyExists");
    });

    it("lists a person's tenants on every storage, also from before the map", async () => {
        const person = { id: "old-person", email: "old-person@example.com" };
        await app.run("storeOldUser", { tenant: "on-a", ...person });
        await app.run("storeOldUser", { tenant: "on-b", ...person });
        const token = await app.nativeToken(person.id);

        expect(await app.enter(token)).toMatchObject({
            isLoggedIn: false,
            tenants: ["on-a", "on-b"]
        });
        expect(await app.enter(token, "on-a")).toMatchObject({
            isLoggedIn: true,
            tenants: ["on-a", "on-b"]
        });
    });

    it("no longer lists a tenant that a person was removed from, and finds the ones left", async () => {
        const person = { id: "leaving", email: "leaving@example.com" };
        for (const tenant of ["on-a", "on-b", "on-root"]) {
            await app.run("addUser", { tenant, ...person });
        }
        const token = await app.nativeToken(person.id);
        expect((await app.enter(token)).tenants).toEqual(["on-a", "on-b", "on-root"]);

        await app.run("removeUser", { tenant: "on-b", ...person });

        expect((await app.enter(token)).tenants).toEqual(["on-a", "on-root"]);
        // What deleting a Cognito account depends on, asked on a storage with none of the others.
        const found = await app.run("findRecords", { tenant: "on-b", id: person.id });
        expect(found).toEqual({ tenants: ["on-a", "on-root"] });
    });

    it("lists the tenants an Okta or Auth0 user has signed in to, on any storage", async () => {
        const token = app.oktaToken("okta-user");
        expect(await app.enter(token, "on-a")).toMatchObject({
            isLoggedIn: true,
            tenants: ["on-a"]
        });
        expect(await app.enter(token, "on-b")).toMatchObject({
            isLoggedIn: true,
            tenants: ["on-a", "on-b"]
        });
    });

    it("doesn't list a moved tenant for a user it left on its old storage", async () => {
        await app.createTenant("moving", PG_A);
        const person = { id: "removed-later", email: "removed-later@example.com" };
        await app.run("addUser", { tenant: "moving", ...person });
        await app.run("copy", { tenant: "moving", source: PG_A, target: PG_B });
        await app.run("setTenant", { tenant: "moving", settings: { storage: PG_B } });
        await app.run("removeUser", { tenant: "moving", ...person });

        // Not even when the person has to be looked up on the storages.
        await app.forgetMaps();
        expect((await app.enter(await app.nativeToken(person.id))).code).toBe(NOT_AUTHORIZED);
        expect(await app.run("findRecords", { tenant: "root", id: person.id })).toEqual({
            tenants: []
        });
    });

    it("finds a tenant that moved after its storage was down for a person's first lookup", async () => {
        await app.createTenant("wandering", PG_A);
        const person = { id: "looked-up-early", email: "looked-up-early@example.com" };
        await app.run("storeOldUser", { tenant: "wandering", ...person });
        await app.run("storeOldUser", { tenant: "on-b", ...person });
        const token = await app.nativeToken(person.id);

        const pgA = app.server.connections[PG_A];
        await pgA.schema.renameTable("webiny_core_admin_users", "users_out_of_reach");
        expect((await app.enter(token)).tenants).toEqual(["on-b"]);
        await pgA.schema.renameTable("users_out_of_reach", "webiny_core_admin_users");

        await app.run("copy", { tenant: "wandering", source: PG_A, target: PG_B });
        await app.run("setTenant", { tenant: "wandering", settings: { storage: PG_B } });

        expect((await app.enter(token)).tenants).toEqual(["on-b", "wandering"]);
    });

    it("doesn't wait long for a storage that doesn't answer", async () => {
        const person = { id: "in-a-hurry", email: "in-a-hurry@example.com" };
        await app.run("storeOldUser", { tenant: "on-a", ...person });
        await app.run("storeOldUser", { tenant: "on-b", ...person });
        await storeOldLogin("on-a", "hasty", "hasty@example.com");
        const token = await app.nativeToken(person.id);

        // Its only connection is taken, so every query on it waits.
        const taken = await app.server.connections[PG_B].transaction();
        const startedAt = performance.now();
        const entered = await app.enter(token, "on-a");
        const { code } = await app.signIn("nobody@example.com", "a-password");
        const waitedMs = performance.now() - startedAt;
        const signedIn = await app.signIn("hasty@example.com", "password of hasty");
        await taken.rollback();

        expect(entered).toMatchObject({ isLoggedIn: true, tenants: ["on-a"] });
        // It could be on the storage that didn't answer.
        expect(code).toBe("SelfHostedAuth/Credentials/PersistenceError");
        expect(signedIn.token).toBeTruthy();
        expect(waitedMs).toBeLessThan(10_000);
        expect((await app.enter(token)).tenants).toEqual(["on-a", "on-b"]);
    });
});

describe("signing in while a storage is down", () => {
    let app: SignInServer;
    let userId: string;

    beforeAll(async () => {
        app = await SignInServer.start();
        await app.createTenant("on-a", PG_A);
        await app.createTenant("on-b", PG_B);
        userId = (await app.createUser("on-a", "up@example.com")).id!;
        const person = { id: "both", email: "both@example.com" };
        await app.run("addUser", { tenant: "on-a", ...person });
        await app.run("addUser", { tenant: "on-b", ...person });
        await app.forgetMaps();
        // The API's connection to it no longer works.
        await app.server.connections[PG_B].destroy();
    });

    afterAll(async () => {
        await app.close();
    });

    it("signs in everyone whose storage works, and doesn't call an unknown email wrong", async () => {
        expect((await app.signIn("up@example.com", "first-password")).token).toBeTruthy();
        expect((await app.signIn("on-b-user@example.com", "a-password")).code).toBe(
            "SelfHostedAuth/Credentials/PersistenceError"
        );
        // It could be on the storage that is down.
        expect((await app.createUser("on-a", "new@example.com")).code).toBe(
            "SelfHostedAuth/Credentials/PersistenceError"
        );
    });

    it("changes the password of a user whose storage works", async () => {
        await app.signIn("up@example.com", "first-password");
        const update = `mutation Update($id: ID!, $data: AdminUsersUpdateInput!) {
            adminUsers { updateUser(id: $id, data: $data) { error { code } } }
        }`;
        const changes = { id: userId, data: { password: "second-password" } };
        const options = { token: app.adminToken, tenant: "on-a" };

        const { adminUsers } = await app.send(update, changes, options);

        expect(adminUsers.updateUser.error).toBeNull();
        expect((await app.signIn("up@example.com", "second-password")).token).toBeTruthy();
    });

    it("lists the tenants it can find, but doesn't say a person has no others", async () => {
        expect((await app.enter(await app.nativeToken("both"))).tenants).toEqual(["on-a"]);
        expect(await app.run("findRecords", { tenant: "on-a", id: "both" })).toEqual({
            error: "Security/AdminUser/Persistence"
        });
        expect((await app.enter(await app.nativeToken("stranger"))).code).toBe(
            "Security/AdminUser/Persistence"
        );
    });
});
