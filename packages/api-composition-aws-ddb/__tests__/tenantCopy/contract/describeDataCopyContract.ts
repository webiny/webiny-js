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
                "core/keyValues:skipped": 1,
                "auditLogs/logs:skipped": 1
            });
            expect(report.counts).toMatchObject({
                "core/teams": { "core/teams": 1 },
                // The installation creates one.
                "core/apiKeys": { "core/apiKeys": 3 },
                "core/users": { "core/users": 2 },
                "core/keyValues": { "core/keyValues": 7 },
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

        it("stops an earlier copy that wakes up once another one has started", async () => {
            const older = await driver.copyUntil(({ checkpoint }) => checkpoint.stage === "copy", {
                copyId: "older"
            });
            const halfway = await driver.copy({
                batches: 3,
                from: older.checkpoint,
                copyId: "older"
            });
            await driver.run("editData", { tenant: MOVED });
            await driver.copy();
            const rows = await rowsOf(MOVED, true);

            const { checkpoint: from } = halfway;
            await expect(driver.copy({ from, copyId: "older" })).rejects.toThrow(
                "can no longer be changed by this copy"
            );
            expect(await rowsOf(MOVED, true)).toEqual(rows);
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

        it("fails when a record is missing, has other content, or wasn't copied", async () => {
            const { knex } = backend;
            const { checkpoint } = await driver.copyUntil(({ checkpoint }) => {
                return checkpoint.stage === "verify";
            });
            const expectFailure = (message: RegExp) => {
                return expect(driver.copy({ from: checkpoint })).rejects.toThrow(message);
            };
            const key = { tenant: MOVED, id: "shop" };
            const stored = await knex("webiny_core_api_keys").where(key).first();

            await knex("webiny_core_api_keys").where(key).delete();
            await expectFailure(/one of the API keys is missing in the copy: \\+"shop\\+"/);

            // The columns too, not only the record as a whole.
            await knex("webiny_core_api_keys").insert({ ...stored, token: "wat_other" });
            await expectFailure(/one of the API keys has other content in the copy: \\+"shop\\+"/);

            await knex("webiny_core_api_keys").where(key).update(stored);
            const extra = { ...stored, id: "extra", slug: "extra", token: "extra" };
            await knex("webiny_core_api_keys").insert(extra);
            await expectFailure(/API keys: 3 were copied, 4 are in the copy/);

            await knex("webiny_core_api_keys").where({ id: "extra" }).delete();
            await knex("webiny_core_key_value_collection").where({ scope: MOVED }).delete();
            await expectFailure(/one of the key-value records has other content in the copy/);

            await driver.copy();
            await expectExactCopy();
        });

        it("finds and checks in the source what a full read of it has", async () => {
            const { source } = backend;
            await driver.run("createTenant", { tenant: NEIGHBOUR, storage: source });
            await driver.run("writeData", { tenant: NEIGHBOUR });

            const ways = await driver.run("readInEveryWay", { tenant: MOVED, storage: source });
            const logs = ways["auditLogs/logs"];
            expect(logs.checkedCursors).toEqual([`${MOVED}-log-1`, `${MOVED}-log-2`]);
            // Without the content.
            expect(logs.checkedData).toEqual({ id: `${MOVED}-log-1` });

            const byKey = (a: { key: string }, b: { key: string }) => (a.key < b.key ? -1 : 1);
            for (const way of Object.values<any>(ways)) {
                expect(way.found.sort(byKey)).toEqual(way.read.sort(byKey));
                expect(way.checkedCursors ?? way.liveCursors).toEqual(way.liveCursors);
            }
        });

        it("doesn't fail on what expires before the copy is compared", async () => {
            const expiresAt = Date.now() + 4000;
            await driver.run("storeKeyValue", { tenant: MOVED, key: "soon", value: 1, expiresAt });
            await driver.run("storeAuditLog", { tenant: MOVED, id: "soon", expiresAt });
            const { checkpoint } = await driver.copyUntil(({ checkpoint }) => {
                return checkpoint.stage === "verify";
            });
            await new Promise(resolve => setTimeout(resolve, expiresAt + 1100 - Date.now()));

            const { report } = await driver.copy({ from: checkpoint });
            expect(report?.counts["core/keyValues"]).toEqual({ "core/keyValues": 8 });
            expect(report?.counts["auditLogs/logs"]).toEqual({ "auditLogs/logs": 3 });
        });

        it("notes the same fingerprints for what is read back from Postgres", async () => {
            await driver.copy();
            await driver.run("compareWithCopy", { tenant: MOVED, storage: backend.target });
            const notes = await backend
                .knex("webiny_tenant_copied_records")
                .where({ tenant: MOVED })
                .select("kind", "key", "changedIn", "seenIn");
            expect(new Set(notes.map(note => note.kind)).size).toBeGreaterThan(5);
            expect(notes.filter(note => note.changedIn !== null || note.seenIn !== 2)).toEqual([]);
        });
    });
};
