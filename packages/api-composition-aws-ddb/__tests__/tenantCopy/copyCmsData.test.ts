import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CopyDriver } from "./contract/CopyDriver.js";
import { describeCmsCopyContract } from "./contract/describeCmsCopyContract.js";
import { startCopyBackend } from "./startCopyBackend.js";

describeCmsCopyContract("DynamoDB to Postgres", startCopyBackend);

describe("copying text that Postgres can't store", () => {
    it("copies the entry without those characters", async () => {
        const backend = await startCopyBackend();
        const tenant = "with-odd-text";
        const driver = new CopyDriver(backend, tenant);
        await driver.run("createTenant", { tenant, storage: "default" });
        await driver.run("write", { tenant });
        await driver.run("createEntry", {
            tenant,
            id: "odd",
            values: { title: "a\u0000b\ud83d", body: "c\u0000d" }
        });

        await driver.copy();
        const row = await backend.knex("webiny_cms_entries").where({ id: "odd#0001" }).first();
        expect(row.data.values).toEqual({ "text@title": "ab\ufffd", "long-text@body": "cd" });
        await backend.close();
    });
});

describe("copying a tenant's CMS data to DynamoDB", () => {
    it("is refused before anything is written", async () => {
        const backend = await startCopyBackend();
        const tenant = "on-postgres";
        const { source, target } = backend;
        const driver = new CopyDriver({ ...backend, source: target, target: source }, tenant);

        await driver.run("createTenant", { tenant, storage: target });
        await expect(driver.copy()).rejects.toThrow(
            "it can't import roles, teams, API keys, users, key-value records, audit logs, content model groups, content models, content entries"
        );
        await backend.close();
    });
});
