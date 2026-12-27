import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CopyDriver } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/CopyDriver.js";
import { describeCmsCopyContract } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/describeCmsCopyContract.js";
import { startCopyBackend } from "./startCopyBackend.js";

describeCmsCopyContract("Postgres to Postgres", () => startCopyBackend("pglite"));

describe("the statements of a copy to Postgres", () => {
    it("reads a model's scope once per call, and replaces a batch of many models at once", async () => {
        const backend = await startCopyBackend("pglite");
        const tenant = "counted";
        const driver = new CopyDriver(backend, tenant);
        await driver.run("createTenant", { tenant, storage: "default" });
        await driver.run("write", { tenant });

        const statements: string[] = [];
        backend.knex.on("query", ({ sql }: { sql: string }) => statements.push(sql));
        const copy = async (batchSize: number) => {
            statements.length = 0;
            await driver.copy({ batchSize });
            const count = (pattern: RegExp) => statements.filter(sql => pattern.test(sql)).length;
            return {
                deletes: count(/^DELETE FROM "webiny_cms_entries" .*unnest/s),
                inserts: count(/^insert into "webiny_cms_entries"/),
                scopeReads: count(/^SELECT scope_id, .* FROM "webiny_cms_scopes" .* FOR UPDATE/)
            };
        };

        const together = await copy(50);
        const scopes = await backend.knex("webiny_cms_scopes").where({ tenant });
        expect(scopes.length).toBeGreaterThan(1);
        expect(together).toEqual({ deletes: 1, inserts: 1, scopeReads: scopes.length });

        const oneByOne = await copy(1);
        expect(oneByOne.deletes).toBeGreaterThan(scopes.length);
        expect(oneByOne.scopeReads).toBe(scopes.length);
        await backend.close();
    });
});

describe("copying a tenant's CMS data from SQLite", () => {
    it("is refused before anything is written", async () => {
        const backend = await startCopyBackend("sqlite");
        const tenant = "on-sqlite";
        const driver = new CopyDriver(backend, tenant);
        await driver.run("createTenant", { tenant, storage: "default" });
        await expect(driver.copy()).rejects.toThrow(
            "it can't export roles, teams, API keys, users, key-value records, audit logs, content model groups, content models, content entries"
        );
        await backend.close();
    });
});
