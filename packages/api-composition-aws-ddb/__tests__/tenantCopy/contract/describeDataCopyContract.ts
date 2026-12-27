import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CopyBackend } from "./CopyBackend.js";
import { CopyDriver } from "./CopyDriver.js";

const MOVED = "moved";
const NEIGHBOUR = "neighbour";
const NEIGHBOUR_ON_TARGET = "neighbour-on-target";

/* The target's tables, with the column that has the tenant. */
const TABLES = {
    webiny_core_roles: "tenant",
    webiny_core_teams: "tenant",
    webiny_core_api_keys: "tenant",
    webiny_core_admin_users: "tenant",
    webiny_core_key_value: "scope",
    webiny_core_key_value_collection: "scope",
    webiny_audit_logs: "tenant"
};

/* What must hold for every storage a tenant can move away from, for all data but the CMS's. */
export const describeDataCopyContract = (name: string, start: () => Promise<CopyBackend>): void => {
    describe(`copying a tenant's users, keys, settings and logs: ${name}`, () => {
        let backend: CopyBackend;
        let driver: CopyDriver;

        const read = (tenant: string, storage: string) => {
            return driver.run("readData", { tenant, storage });
        };

        const expectExactCopy = async () => {
            const copied = await read(MOVED, backend.target);
            expect(copied).toEqual(await read(MOVED, backend.source));
        };

        const rowsOf = async (tenant: string, isIncluded: boolean) => {
            const rows: Record<string, string[]> = {};
            for (const [table, column] of Object.entries(TABLES)) {
                const result = await backend.knex.raw(
                    `SELECT row_to_json(t)::text AS row FROM "${table}" t
                     WHERE "${column}" ${isIncluded ? "=" : "<>"} ?`,
                    [tenant]
                );
                rows[table] = result.rows.map((row: { row: string }) => row.row).sort();
            }
            return rows;
        };

        beforeEach(async () => {
            backend = await start();
            driver = new CopyDriver(backend, MOVED);
            await driver.run("createTenant", { tenant: MOVED, storage: backend.source });
            await driver.run("writeData", { tenant: MOVED });
        });

        afterEach(async () => {
            await backend.close();
        });

        it("copies everything, one record per call, and leaves other tenants alone", async () => {
            const { source, target } = backend;
            await driver.run("createTenant", { tenant: NEIGHBOUR, storage: source });
            await driver.run("writeData", { tenant: NEIGHBOUR });
            await driver.run("createTenant", { tenant: NEIGHBOUR_ON_TARGET, storage: target });
            await driver.run("writeData", { tenant: NEIGHBOUR_ON_TARGET });
            const others = await rowsOf(MOVED, false);
            const inSource = await Promise.all(
                ["root", NEIGHBOUR, MOVED].map(tenant => read(tenant, source))
            );

            const { stats, report } = await driver.copyInManyCalls(1);

            await expectExactCopy();
            const copied = await read(MOVED, target);
            expect(copied.values["settings"].value.nested.list).toEqual([1, "two", null]);
            expect(copied.chats.map((chat: any) => chat.key)).toEqual(["chat-1", "chat-2"]);
            expect(copied.logs.filter(Boolean)).toHaveLength(2);

            expect(await rowsOf(MOVED, false)).toEqual(others);
            for (const [index, tenant] of ["root", NEIGHBOUR, MOVED].entries()) {
                expect(await read(tenant, source)).toEqual(inSource[index]);
            }

            expect(stats.unmatched).toEqual({});
            expect(stats.blackholed).toEqual({
                "core/keyValues:skipped": 2,
                "auditLogs/logs:skipped": 1
            });
            expect(report.counts).toMatchObject({
                "core/teams": { "core/teams": 1 },
                // The installation creates one.
                "core/apiKeys": { "core/apiKeys": 3 },
                "core/users": { "core/users": 2 },
                "core/keyValues": { "core/keyValues": 6 },
                "auditLogs/logs": { "auditLogs/logs": 2 }
            });
            expect(report.unrecognised).toEqual({ count: 0, examples: [] });
        });

        it("keeps when a key-value record expires", async () => {
            await driver.copy();
            const rows = await backend
                .knex("webiny_core_key_value")
                .where({ scope: MOVED })
                .whereNotNull("expiresAt");
            expect(rows.map(row => row.key)).toEqual(["expiring"]);
            const inHours = (rows[0].expiresAt.getTime() - Date.now()) / 3_600_000;
            expect(inHours).toBeGreaterThan(23);
            expect(inHours).toBeLessThan(24.1);
        });

        it("replaces an earlier copy, after edits and deletes in the source", async () => {
            await driver.copy();
            await driver.run("editData", { tenant: MOVED });
            await driver.copyInManyCalls(1);

            await expectExactCopy();
            const copied = await read(MOVED, backend.target);
            expect(copied.users).toHaveLength(1);
            expect(copied.values["flag"]).toBeNull();
            expect(copied.chats.map((chat: any) => chat.key)).toEqual(["chat-2"]);

            const again = await rowsOf(MOVED, true);
            await driver.copy();
            expect(await rowsOf(MOVED, true)).toEqual(again);
        });

        it("repeats a batch of every kind that was written but not saved", async () => {
            let result = await driver.copyUntil(({ checkpoint }) => checkpoint.stage === "copy");
            while (result.checkpoint.stage === "copy") {
                const from = result.checkpoint;
                await driver.copy({ batchSize: 1, batches: 1, from });
                result = (await driver.copy({ batchSize: 1, batches: 1, from })) as typeof result;
            }
            await driver.copy({ from: result.checkpoint });
            await expectExactCopy();
        });

        it("stops before it changes anything when another tenant has one of the log ids", async () => {
            const tenant = NEIGHBOUR_ON_TARGET;
            await driver.copy();
            await driver.run("createTenant", { tenant, storage: backend.target });
            await driver.run("storeAuditLog", { tenant, id: "shared" });
            await driver.run("storeAuditLog", { tenant: MOVED, id: "shared" });
            const rows = await rowsOf(MOVED, true);
            const others = await rowsOf(MOVED, false);

            await expect(driver.copy({ batchSize: 1 })).rejects.toThrow(
                /nothing was changed there: one of the audit logs has the id \\+"shared\\+", which another tenant uses there/
            );
            expect(await rowsOf(MOVED, true)).toEqual(rows);
            expect(await rowsOf(MOVED, false)).toEqual(others);
        });

        it("fails when the counts differ, and names every difference", async () => {
            const { checkpoint } = await driver.copyUntil(({ checkpoint }) => {
                return checkpoint.stage === "verify";
            });
            await backend
                .knex("webiny_core_api_keys")
                .where({ tenant: MOVED, id: "shop" })
                .delete();
            await backend
                .knex("webiny_core_key_value")
                .where({ scope: MOVED, key: "flag" })
                .delete();
            await driver.run("storeAuditLog", { tenant: MOVED, id: "late" });

            const failed = driver.copy({ from: checkpoint });
            await expect(failed).rejects.toThrow("API keys: 3 in the tenant, 2 in the copy");
            await expect(failed).rejects.toThrow(
                "key-value records: 6 in the tenant, 5 in the copy"
            );
            await expect(failed).rejects.toThrow("audit logs: 3 in the tenant, 2 in the copy");

            await driver.copy();
            await expectExactCopy();
        });

        it("counts and checks in the source what a full read of it has", async () => {
            const { source } = backend;
            await driver.run("createTenant", { tenant: NEIGHBOUR, storage: source });
            await driver.run("writeData", { tenant: NEIGHBOUR });

            const ways = await driver.run("readInEveryWay", { tenant: MOVED, storage: source });
            const logs = ways["auditLogs/logs"];
            expect(logs.counted).toEqual({ "auditLogs/logs": 2 });
            expect(logs.checkedCursors).toEqual([`${MOVED}-log-1`, `${MOVED}-log-2`]);
            // Without the content.
            expect(logs.checkedData).toEqual({ id: `${MOVED}-log-1` });

            for (const way of Object.values<any>(ways)) {
                expect(way.counted ?? way.read).toEqual(way.read);
                expect(way.checkedCursors ?? way.liveCursors).toEqual(way.liveCursors);
            }
        });

        it("doesn't fail on what expires before the counts are compared", async () => {
            const expiresAt = Date.now() + 4000;
            await driver.run("storeKeyValue", { tenant: MOVED, key: "soon", value: 1, expiresAt });
            await driver.run("storeAuditLog", { tenant: MOVED, id: "soon", expiresAt });
            const { checkpoint } = await driver.copyUntil(({ checkpoint }) => {
                return checkpoint.stage === "verify";
            });
            await new Promise(resolve => setTimeout(resolve, expiresAt + 1100 - Date.now()));

            const { report } = await driver.copy({ from: checkpoint });
            const keyValues = backend.areKeyValuesCountedByCopy ? 7 : 6;
            expect(report?.counts["core/keyValues"]).toEqual({ "core/keyValues": keyValues });
            expect(report?.counts["auditLogs/logs"]).toEqual({ "auditLogs/logs": 2 });
        });
    });
};
