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

const ARTICLES = ["binned", "expiring", "plain", "revisions", "unpublished"];
const TABLES = [
    "webiny_cms_groups",
    "webiny_cms_models",
    "webiny_cms_entries",
    "webiny_aco_folders",
    "webiny_aco_folder_grants"
];

type Folders = Record<"parent" | "child" | "grandchild", string>;

/* What must hold for every storage a tenant can move away from. The target is Postgres. */
export const describeCmsCopyContract = (name: string, start: () => Promise<CopyBackend>): void => {
    describe(`copying a tenant's CMS data: ${name}`, () => {
        let backend: CopyBackend;
        let driver: CopyDriver;
        let folders: Folders;

        const run: CopyDriver["run"] = (action, args) => driver.run(action, args);
        const copy: CopyDriver["copy"] = args => driver.copy(args);
        const copyInManyCalls: CopyDriver["copyInManyCalls"] = (batchSize, args) => {
            return driver.copyInManyCalls(batchSize, args);
        };
        /* Stops once this many entries are written. */
        const copyEntries = (count: number) => {
            return driver.copyUntil(
                ({ stats }) => (stats.transferred["cms/entries"] ?? 0) >= count,
                { batchSize: 2 }
            );
        };

        const read = (storage: string, articles = ARTICLES) => {
            const args = { tenant: MOVED, storage, articles, folders: Object.values(folders) };
            return run("read", args);
        };

        const expectExactCopy = async (articles = ARTICLES) => {
            const copied = await read(backend.target, articles);
            expect(copied).toEqual(await read(backend.source, articles));
        };

        const rowsOf = async (tenant: string, isIncluded: boolean) => {
            const rows: Record<string, string[]> = {};
            const operator = isIncluded ? "=" : "<>";
            for (const table of TABLES) {
                const result = await backend.knex.raw(
                    `SELECT row_to_json(t)::text AS row FROM "${table}" t WHERE tenant ${operator} ?`,
                    [tenant]
                );
                rows[table] = result.rows.map((row: { row: string }) => row.row).sort();
            }
            const search = await backend.knex.raw(
                `SELECT s.view, s.id FROM "webiny_cms_search" s JOIN "webiny_cms_scopes" c
                 USING (scope_id) WHERE c.tenant ${operator} ?`,
                [tenant]
            );
            rows.search = search.rows.map((row: object) => JSON.stringify(row)).sort();
            return rows;
        };

        const switchToTarget = () => {
            return run("setTenant", { tenant: MOVED, settings: { storage: backend.target } });
        };

        beforeEach(async () => {
            backend = await start();
            driver = new CopyDriver(backend, MOVED);
            await run("createTenant", { tenant: MOVED, storage: backend.source });
            folders = await run("write", { tenant: MOVED });
        });

        afterEach(async () => {
            await backend.close();
        });

        it("copies everything, one record per call, and leaves other tenants alone", async () => {
            await run("createTenant", { tenant: NEIGHBOUR, storage: backend.source });
            await run("write", { tenant: NEIGHBOUR });
            await run("createTenant", { tenant: NEIGHBOUR_ON_TARGET, storage: backend.target });
            await run("write", { tenant: NEIGHBOUR_ON_TARGET });
            const others = await rowsOf(MOVED, false);

            const { calls, stats } = await copyInManyCalls(1);

            await expectExactCopy();
            expect(await rowsOf(MOVED, false)).toEqual(others);
            expect(calls).toBeGreaterThan(10);
            expect(stats.unmatched).toEqual({});
            expect(stats.blackholed).toEqual({ "cms/entries:skipped": 2 });

            const counts = await run("count", { tenant: MOVED, storage: backend.target });
            expect(counts["cms/entries"]).toMatchObject({ article: 7, gone: 1, wbyAcoFolder: 3 });
            expect(counts["cms/entries"]).not.toHaveProperty("wbyTask");
            expect(counts["cms/groups"]["cms/groups"]).toBe(stats.transferred["cms/groups"]);
            expect(counts["cms/models"]["cms/models"]).toBe(stats.transferred["cms/models"]);
        });

        it("keeps the values of a field the model no longer has", async () => {
            await copy();

            const row = await backend
                .knex("webiny_cms_entries")
                .where({ tenant: MOVED, id: "plain#0001" })
                .first();
            expect(row.data.values).toEqual({
                "text@title": "plain",
                "long-text@body": "About quokkas",
                "long-text@removed": "Kept text"
            });
        });

        it("runs the tenant on the target: lists, search, folders and publishing", async () => {
            await copyInManyCalls(2);
            await switchToTarget();

            expect(await run("list", { tenant: MOVED })).toEqual({
                latest: ["expiring#0001", "plain#0001", "revisions#0003", "unpublished#0001"],
                published: ["revisions#0002"],
                binned: ["binned#0001"],
                found: ["plain#0001"],
                folders: {
                    "root/parent": ["admin:owner owner"],
                    "root/parent/child": ["admin:editor editor", "admin:owner owner"],
                    "root/parent/child/grandchild": ["admin:editor editor", "admin:owner owner"]
                }
            });

            await run("publish", { tenant: MOVED, id: "revisions#0003" });
            await run("createEntry", { tenant: MOVED, id: "new" });
            await run("updateFolder", {
                tenant: MOVED,
                id: folders.parent,
                data: { slug: "renamed" }
            });

            const list = await run("list", { tenant: MOVED });
            expect(list.published).toEqual(["revisions#0003"]);
            expect(list.latest).toContain("new#0001");
            expect(Object.keys(list.folders).sort()).toEqual([
                "root/renamed",
                "root/renamed/child",
                "root/renamed/child/grandchild"
            ]);
            const published = await backend
                .knex("webiny_cms_entries")
                .where({ tenant: MOVED, entry_id: "revisions", is_published: true });
            expect(published.map(row => row.id)).toEqual(["revisions#0003"]);
        });

        it("replaces an earlier copy, after edits and deletes in the source", async () => {
            await copy();
            await run("edit", { tenant: MOVED });
            await copyInManyCalls(2);

            await expectExactCopy(["added", "binned", "expiring", "plain", "revisions"]);
            const list = await run("list", { tenant: MOVED, storage: backend.target });
            expect(list.latest).toEqual([
                "added#0001",
                "expiring#0001",
                "plain#0001",
                "revisions#0002"
            ]);
            // Its text was edited, so the old search row is gone.
            expect(list.found).toEqual([]);

            const again = await rowsOf(MOVED, true);
            await copy();
            expect(await rowsOf(MOVED, true)).toEqual(again);
        });

        it("deletes a large earlier copy in many calls", async () => {
            const { knex, target } = backend;
            const entries = "webiny_cms_entries";
            const countEntries = async () => {
                const [{ count }] = await knex(entries)
                    .where({ tenant: MOVED })
                    .count("* as count");
                return Number(count);
            };
            await copy();
            const expected = await rowsOf(MOVED, true);
            const { scope_id } = await knex("webiny_cms_scopes")
                .where({ tenant: MOVED, model_id: "article" })
                .first();
            await knex.raw(
                `INSERT INTO "${entries}" (tenant, model_id, id, entry_id, version, data)
                 SELECT ?, 'article', 'old-' || n || '#0001', 'old-' || n, 1, '{}'
                 FROM generate_series(1, 4500) n`,
                [MOVED]
            );
            await knex.raw(
                `INSERT INTO "webiny_cms_search" (scope_id, view, entry_id, id)
                 SELECT ?, 1, 'old-' || n, 'old-' || n || '#0001' FROM generate_series(1, 4500) n`,
                [scope_id]
            );
            const before = await countEntries();

            const checked = await driver.copyUntil(({ checkpoint }) => checkpoint.stage === "copy");
            expect(await rowsOf(MOVED, true)).not.toEqual(expected);
            expect(await countEntries()).toBe(before);

            // The first search rows are deleted.
            const { checkpoint } = await copy({ batches: 1, from: checked.checkpoint });
            expect(checkpoint).toMatchObject({ stage: "copy", place: { shard: null } });
            expect((await rowsOf(MOVED, true)).search.length).toBeGreaterThan(2000);
            expect(await countEntries()).toBe(before);

            // The rest of the search rows, and then the first entries.
            let result = await copy({ batches: 2, from: checkpoint });
            expect(await countEntries()).toBeLessThan(before);
            expect(await countEntries()).toBeGreaterThan(2000);
            while (result.checkpoint) {
                result = await copy({ batches: 1, from: result.checkpoint });
            }
            await expectExactCopy();
            expect(await rowsOf(MOVED, true)).toEqual(expected);
            const list = await run("list", { tenant: MOVED, storage: target });
            expect(list.found).toEqual(["plain#0001"]);
        });

        it("writes a batch earlier when its records are large", async () => {
            const oneByOne = await copyInManyCalls(1);
            const bySize = await copyInManyCalls(50, { maxBatchBytes: 1 });
            expect(bySize.stats).toEqual(oneByOne.stats);
            expect(bySize.calls).toBeGreaterThan(10);
            await expectExactCopy();
        });

        it("repeats a batch that was written but not saved", async () => {
            const first = await copyEntries(4);
            await copy({ batchSize: 2, batches: 2, from: first.checkpoint });
            await copy({ batchSize: 2, from: first.checkpoint });
            await expectExactCopy();
            const repeated = await rowsOf(MOVED, true);

            await copy();
            expect(repeated).toEqual(await rowsOf(MOVED, true));
        });

        it("counts all revisions of an entry until the last one has expired", async () => {
            const { knex, target } = backend;
            const now = Math.floor(Date.now() / 1000);
            const revisions: [entryId: string, version: number, expiresAt: number | null][] = [
                ["first-is-live", 1, null],
                ["first-is-live", 2, now - 60],
                ["last-is-live", 1, now - 60],
                ["last-is-live", 2, now + 3600],
                ["all-expired", 1, now - 60],
                ["all-expired", 2, now - 60]
            ];
            const rows = revisions.map(([entryId, version, expiresAt]) => ({
                tenant: MOVED,
                model_id: "partly",
                id: `${entryId}#${version}`,
                entry_id: entryId,
                version,
                data: JSON.stringify({ expiresAt })
            }));
            await copy();
            await knex("webiny_cms_entries").insert(rows);

            const counts = await run("count", { tenant: MOVED, storage: target });
            expect(counts["cms/entries"]).toMatchObject({ article: 7, partly: 4 });
        });

        it("counts in the source what a full read of it has", async () => {
            const { source } = backend;
            await run("createTenant", { tenant: NEIGHBOUR, storage: source });
            await run("write", { tenant: NEIGHBOUR });
            const entries = {
                "first-is-live": [false, true],
                "last-is-live": [true, false],
                "all-expired": [true, true]
            };
            await run("writeExpiringRevisions", { tenant: MOVED, entries });

            const ways = await run("readInEveryWay", { tenant: MOVED, storage: source });
            const { read, counted } = ways["cms/entries"];
            expect(counted).toMatchObject({ article: 11, gone: 1, wbyAcoFolder: 3 });
            expect(counted).toEqual(read);

            const { report } = await copy();
            expect(report?.counts["cms/entries"]).toEqual(read);
        });

        it("doesn't count an entry that expires before the counts are compared", async () => {
            const expiresAt = Math.ceil(Date.now() / 1000) + 4;
            await run("createEntry", { tenant: MOVED, id: "soon", expiresAt });
            const { checkpoint } = await driver.copyUntil(({ checkpoint }) => {
                return checkpoint.stage === "verify";
            });
            await new Promise(resolve => setTimeout(resolve, expiresAt * 1000 + 100 - Date.now()));

            const { report } = await copy({ from: checkpoint });
            expect(report?.counts["cms/entries"]).toMatchObject({ article: 7, gone: 1 });
        });

        it("never touches the storage the tenant runs on", async () => {
            const stopped = await copyEntries(4);
            await switchToTarget();
            const rows = await rowsOf(MOVED, true);
            const refused = `Tenant \\"${MOVED}\\" runs on storage`;

            await expect(copy({ from: stopped.checkpoint })).rejects.toThrow(refused);
            await expect(copy()).rejects.toThrow(refused);
            expect(await rowsOf(MOVED, true)).toEqual(rows);
        });

        it("copies a disabled tenant, and leaves it disabled", async () => {
            await run("setTenant", { tenant: MOVED, status: "disabled" });
            await copy();
            await run("setTenant", { tenant: MOVED, status: "enabled" });
            await expectExactCopy();
        });
    });
};
