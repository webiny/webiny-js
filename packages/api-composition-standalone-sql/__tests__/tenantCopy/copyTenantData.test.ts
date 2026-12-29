import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import { AdminUsersStorageOperations } from "@webiny/api-core/features/users/shared/storageAbstractions.js";
import { DeleteCredentialStorageOperation } from "@webiny/self-hosted-auth";
import { GetCredentialByUserIdStorageOperation } from "@webiny/self-hosted-auth";
import { SaveCredentialStorageOperation } from "@webiny/self-hosted-auth";
import type { CopyBackend } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/CopyBackend.js";
import { CopyDriver } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/CopyDriver.js";
import { describeDataCopyContract } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/describeDataCopyContract.js";
import { user } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/tenantData.js";
import { startCopyBackend } from "./startCopyBackend.js";

describeDataCopyContract("Postgres to Postgres", () => startCopyBackend("pglite"));

const MOVED = "moved";
const NEIGHBOUR = "neighbour";
const LOGINS = "webiny_self_hosted_credentials";

interface UserArgs {
    id: string;
    email: string;
}

const actions = {
    createLogin: async (scope: TenantScope.Interface, { id, email }: UserArgs) => {
        const users = scope.resolve(AdminUsersStorageOperations);
        await users.createUser({ user: user(id, email) as never });
        const now = new Date().toISOString();
        await scope.resolve(SaveCredentialStorageOperation).execute({
            credential: {
                userId: id,
                email,
                passwordHash: `hash of ${id}`,
                createdOn: now,
                updatedOn: now
            }
        });
    },
    deleteLogin: async (scope: TenantScope.Interface, { id, email }: UserArgs) => {
        await scope.resolve(DeleteCredentialStorageOperation).execute({ userId: id });
        const users = scope.resolve(AdminUsersStorageOperations);
        await users.deleteUser({ user: user(id, email) as never });
    },
    /* A new password. */
    changeLogin: async (scope: TenantScope.Interface, { id }: UserArgs) => {
        const find = scope.resolve(GetCredentialByUserIdStorageOperation);
        const credential = (await find.execute({ userId: id }))!;
        const passwordHash = `new hash of ${id} on ${scope.storage}`;
        await scope.resolve(SaveCredentialStorageOperation).execute({
            credential: { ...credential, passwordHash }
        });
    },
    readLogin: (scope: TenantScope.Interface, { id }: UserArgs) => {
        return scope.resolve(GetCredentialByUserIdStorageOperation).execute({ userId: id });
    }
};

describe("copying a tenant's self-hosted logins", () => {
    let backend: CopyBackend;
    let driver: CopyDriver;

    const createLogin = (tenant: string, id: string) => {
        return driver.run("createLogin", { tenant, id, email: `${id}@example.com` });
    };

    /* The ids on the target. */
    const listLogins = async (): Promise<string[]> => {
        return backend.knex(LOGINS).orderBy("user_id").pluck("user_id");
    };

    beforeEach(async () => {
        backend = await startCopyBackend("pglite", actions);
        driver = new CopyDriver(backend, MOVED);
        await driver.run("createTenant", { tenant: MOVED, storage: backend.source });
        await createLogin(MOVED, "ann");
        await createLogin(MOVED, "bob");
    });

    afterEach(async () => {
        await backend.close();
    });

    it("copies the tenant's own, and no other tenant's", async () => {
        const { source, target } = backend;
        await driver.run("createTenant", { tenant: NEIGHBOUR, storage: source });
        await createLogin(NEIGHBOUR, "cat");
        await driver.run("createTenant", { tenant: "on-target", storage: target });
        await createLogin("on-target", "dan");

        // Without a login, and before the others in the order of the ids.
        const record = user("aaron", "aaron@example.com");
        await driver.run("storeRecord", { tenant: MOVED, type: "user", record });

        const { report } = await driver.copyInManyCalls(1);
        expect(report.counts["selfHostedAuth/logins"]).toEqual({ "selfHostedAuth/logins": 2 });
        expect(await listLogins()).toEqual(["ann", "bob", "dan"]);
        const read = (storage: string) => {
            return driver.run("readLogin", { tenant: MOVED, storage, id: "ann" });
        };
        expect(await read(target)).toEqual(await read(source));
    });

    it("deletes the login of a user that is gone, also after a copy that didn't finish", async () => {
        await driver.copyUntil(
            ({ stats }) => (stats.transferred["selfHostedAuth/logins"] ?? 0) > 0,
            {
                batchSize: 1
            }
        );
        const [copied] = await listLogins();
        expect(await listLogins()).toHaveLength(1);
        await driver.run("deleteLogin", {
            tenant: MOVED,
            id: copied,
            email: `${copied}@example.com`
        });

        await driver.copy();
        expect(await listLogins()).toEqual(["ann", "bob"].filter(id => id !== copied));
    });

    it("brings a user with a login that was created after the users were copied", async () => {
        const { checkpoint } = await driver.copyUntil(
            ({ stats }) => stats.transferred["core/users"] === 2,
            { batchSize: 1 }
        );
        expect(await listLogins()).toEqual([]);
        // Its id is before the others, so the copy is past its place among the users.
        await createLogin(MOVED, "abe");

        const { checkpoint: verified } = await driver.copyUntil(
            ({ checkpoint }) => checkpoint.stage === "verify",
            { from: checkpoint }
        );
        // Without its user, nobody would know whose login it is.
        expect(await listLogins()).toEqual(["ann", "bob"]);

        await driver.copy({ from: verified });
        expect(await listLogins()).toEqual(["abe", "ann", "bob"]);
    });

    it("stops before it changes anything when another tenant has the email", async () => {
        await driver.copy();
        const tenant = "on-target";
        await driver.run("createTenant", { tenant, storage: backend.target });
        await driver.run("createLogin", { tenant, id: "other-eve", email: "eve@example.com" });
        await createLogin(MOVED, "eve");
        const rows = await backend.knex(LOGINS).orderBy("user_id");

        await expect(driver.copy()).rejects.toThrow(
            /one of the self-hosted logins has the email \\+"eve@example.com\\+", which another tenant uses there/
        );
        expect(await backend.knex(LOGINS).orderBy("user_id")).toEqual(rows);
        const users = await backend.knex("webiny_core_admin_users").where({ tenant: MOVED });
        expect(users).toHaveLength(2);
    });

    it("never replaces the login of a user that another tenant has too", async () => {
        const tenant = "on-target";
        await driver.run("createTenant", { tenant, storage: backend.target });
        await driver.run("createLogin", { tenant, id: "ann", email: "ann-there@example.com" });
        const rows = await backend.knex(LOGINS);

        await expect(driver.copy()).rejects.toThrow(
            /one of the self-hosted logins has the user \\+"ann\\+", which another tenant uses there/
        );
        expect(await backend.knex(LOGINS)).toEqual(rows);
    });

    it("carries over what was changed after the switch, and only that", async () => {
        const { source, target } = backend;
        await driver.run("createTenant", { tenant: "on-target", storage: target });
        await driver.run("createLogin", {
            tenant: "on-target",
            id: "other-eve",
            email: "eve@example.com"
        });
        await createLogin(MOVED, "carl");
        await createLogin(MOVED, "dora");
        await driver.copy();
        await driver.run("setTenant", { tenant: MOVED, settings: { storage: target } });
        const onSource = (action: string, id: string, email = `${id}@example.com`) => {
            return driver.run(action, { tenant: MOVED, storage: source, id, email });
        };
        const onTarget = (action: string, id: string) => {
            return driver.run(action, { tenant: MOVED, storage: target, id });
        };
        await onSource("changeLogin", "ann");
        // Someone else has his email now.
        await onSource("deleteLogin", "bob");
        await onSource("createLogin", "new-bob", "bob@example.com");
        await onSource("changeLogin", "carl");
        await onTarget("changeLogin", "carl");
        await onTarget("changeLogin", "dora");
        await onSource("createLogin", "eve");

        const { report } = await driver.catchUp();

        expect(report?.changes["selfHostedAuth/logins"]).toEqual({
            added: 1,
            changed: 1,
            deleted: 1,
            conflicts: 2
        });
        expect(report?.conflicts.first).toMatchObject([
            { key: "carl", reason: "changedInBoth" },
            { key: "eve", reason: "taken", field: "email" }
        ]);
        expect(await listLogins()).toEqual(["ann", "carl", "dora", "new-bob", "other-eve"]);
        expect((await onTarget("readLogin", "ann")).passwordHash).toContain("on default");
        expect((await onTarget("readLogin", "carl")).passwordHash).toContain(`on ${target}`);
        expect((await onTarget("readLogin", "dora")).passwordHash).toContain(`on ${target}`);
        expect((await driver.catchUp()).report?.changes).toEqual({});
    });
});
