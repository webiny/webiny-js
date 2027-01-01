import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createGraphql } from "../../tenantStorages/pgTenantStorage.js";
import type { MoveBackend } from "./MoveBackend.js";
import { MoveDriver } from "./MoveDriver.js";

const MOVED = "moved";
const ARTICLES = ["plain", "revisions", "unpublished", "expiring"];
/* More than the few whose moves are read one by one. */
const PAGE_OF_TENANTS = [MOVED, ...Array.from({ length: 20 }, (_, index) => `other-${index}`)];
const STEPS = ["check", "copy", "verify", "access", "switch", "catchUp"];
const MINUTE = 60_000;

const passTime = (minutes: number) => vi.setSystemTime(Date.now() + minutes * MINUTE);

/* Moving a tenant in the Tenant Manager, with a task that runs on Lambda. */
export const describeTenantMoveContract = (
    name: string,
    start: () => Promise<MoveBackend>
): void => {
    describe(`moving a tenant to another storage: ${name}`, () => {
        let backend: MoveBackend;
        let driver: MoveDriver;
        let folders: string[];

        const read = async (storage: string, articles = ARTICLES) => {
            const content = { articles, folders };
            return {
                cms: await driver.run("read", { tenant: MOVED, storage, ...content }),
                data: await driver.run("readData", { tenant: MOVED, storage })
            };
        };
        /* What the people in the tenant see. */
        const getDataSync = () => driver.run("getDataSync", { tenant: MOVED });
        const where = () => driver.run("where", { tenant: MOVED });
        const startMove = async () => {
            const { data, error } = await driver.move(MOVED, backend.target);
            expect(error).toBeNull();
            return { id: data.id as string, task: backend.tasks.takeLast() };
        };
        type Task = ReturnType<MoveBackend["tasks"]["takeLast"]>;
        const runUntil = async (task: Task, step: string) => {
            const { handler, tasks } = backend;
            const until = async () => (await driver.getStep(MOVED)) === step;
            expect((await tasks.run(handler, task, { until })).status).toBe("continue");
        };
        /* Longer than it asks for between two rounds, so that there are only a few of them. */
        const runToEnd = (task: Task) => {
            const { handler, tasks } = backend;
            return tasks.run(handler, task, { onWait: () => passTime(9) });
        };

        beforeEach(async () => {
            backend = await start();
            const graphql = createGraphql(backend.handler);
            driver = new MoveDriver((query, variables) => graphql("root", query, variables));
            await driver.createTenant(MOVED, backend.source);
            folders = Object.values(await driver.run("write", { tenant: MOVED }));
            await driver.run("writeData", { tenant: MOVED });
        });

        afterEach(async () => {
            vi.useRealTimers();
            await backend.close();
        });

        it("switches by itself, and ends up with what was changed in every step", async () => {
            const { source, target } = backend;
            const added = ["in-check", "in-copy", "in-verify", "in-access", "after-switch"];
            const addOnSource = (id: string) => {
                return driver.run("createEntry", { tenant: MOVED, storage: source, id });
            };

            const { id, task } = await startMove();
            expect(await driver.findMove(MOVED)).toMatchObject({ id, source, target });
            expect((await driver.move(MOVED, target)).error.code).toBe(
                "TenantManager/TenantMove/Running"
            );
            await addOnSource("in-check");
            await runUntil(task, "copy");
            await driver.run("edit", { tenant: MOVED });
            await addOnSource("in-copy");
            await runUntil(task, "verify");
            await driver.run("editData", { tenant: MOVED });
            await addOnSource("in-verify");
            await runUntil(task, "access");
            await addOnSource("in-access");
            expect(await where()).toBe(source);
            expect(await getDataSync()).toBeNull();
            await runUntil(task, "catchUp");
            expect(await where()).toBe(target);
            expect(await getDataSync()).toEqual({ id, status: "running" });
            expect(await driver.getEntryStorage(MOVED)).toBe(target);
            // By something that was running at the switch.
            await addOnSource("after-switch");
            const { data: followed } = await driver.getMove(MOVED);
            expect(followed).toMatchObject({
                move: { status: "running" },
                waitingTasks: 0,
                catchesUpUntil: null
            });

            expect((await runToEnd(task)).status).toBe("done");
            expect(await getDataSync()).toEqual({ id, status: "finished" });

            const move = await driver.findMove(MOVED);
            expect(move).toMatchObject({
                id,
                status: "finished",
                error: null,
                report: { missingModels: ["gone"], unrecognised: { count: 0, examples: [] } },
                conflicts: { count: 0, first: [] }
            });
            expect(move.steps.map((step: { name: string }) => step.name)).toEqual(STEPS);
            for (const { done, total } of move.copied) {
                expect(done).toBe(total);
            }
            expect(move.roundCount).toBeGreaterThan(1);
            expect(move.rounds[0].changes).toContainEqual(
                expect.objectContaining({ kind: "cms/entries" })
            );
            expect(move.rounds.at(-1).changes).toEqual([]);
            const articles = [...ARTICLES, ...added];
            expect(await read(target, articles)).toEqual(await read(source, articles));
            expect((await driver.listMoves(PAGE_OF_TENANTS)).data).toEqual([move]);
            expect(await driver.run("countTasks", { tenant: "root" })).toBe(0);
            expect(await backend.knex("webiny_tenant_copied_records")).toEqual([]);
        });

        it("does the least in every Lambda run, and leaves the old data as it was", async () => {
            const { source, target } = backend;
            const before = await read(source);
            const { task } = await startMove();

            const { status, runs } = await runToEnd(task);

            expect(status).toBe("done");
            expect(runs).toBeGreaterThan(40);
            expect(await read(target)).toEqual(before);
            await driver.run("createEntry", { tenant: MOVED, id: "after-the-move" });
            await driver.run("publish", { tenant: MOVED, id: "after-the-move#0001" });
            const listed = await driver.run("list", { tenant: MOVED });
            expect(listed.published).toContain("after-the-move#0001");
            expect(listed.latest).toContain("revisions#0003");
            expect(await read(source)).toEqual(before);
        });

        it("can be renamed as soon as it's switched, but not put on another storage", async () => {
            const { source, target } = backend;
            const { task } = await startMove();
            await runUntil(task, "catchUp");

            const renamed = await driver.updateTenant(MOVED, { name: "Renamed" });
            expect(renamed.error).toBeNull();
            expect(await where()).toBe(target);

            const input = { extensions: { storage: source } };
            const moved = await driver.updateTenant(MOVED, input);
            expect(moved.error.message).toContain("its storage can't be changed by editing it");
            expect(await driver.getEntryStorage(MOVED)).toBe(target);
        });

        it("stays where it is when it's canceled in any step before the switch", async () => {
            const { source, target, handler, tasks } = backend;
            for (const step of ["check", "copy", "verify", "access"]) {
                const { id, task } = await startMove();
                await runUntil(task, step);

                const canceled = await driver.cancel(MOVED, id);

                expect(canceled).toMatchObject({ data: { status: "canceled" }, error: null });
                expect(await tasks.runOnce(handler, task)).toBe("done");
                expect(await where()).toBe(source);
                expect(await driver.getStep(MOVED)).toBe(step);
            }

            const { id, task } = await startMove();
            await runUntil(task, "catchUp");
            expect((await driver.cancel(MOVED, id)).error.code).toBe(
                "TenantManager/TenantMove/NotCancelable"
            );
            expect((await runToEnd(task)).status).toBe("done");
            expect(await read(target)).toEqual(await read(source));
        });

        it("doesn't switch to a copy that differs, and starts over when it's tried again", async () => {
            const { source, target, handler, tasks } = backend;
            const { id, task } = await startMove();
            await runUntil(task, "verify");
            await backend
                .knex("webiny_core_api_keys")
                .where({ tenant: MOVED, id: "shop" })
                .delete();

            expect((await tasks.run(handler, task)).status).toBe("error");

            const failed = await driver.findMove(MOVED);
            expect(failed).toMatchObject({
                status: "failed",
                switchedOn: null,
                error: { code: "Tenancy/TenantCopy/Differs" }
            });
            expect(failed.error.message).toContain(
                `one of the API keys is missing in the copy: "shop"`
            );
            expect(await where()).toBe(source);

            const { data: again, error } = await driver.retry(MOVED, id);
            expect(error).toBeNull();
            expect(again.id).not.toBe(id);
            expect((await runToEnd(tasks.takeLast())).status).toBe("done");
            expect(await where()).toBe(target);
            expect(await read(target)).toEqual(await read(source));
        });

        it("goes on with the same move when catching up failed", async () => {
            const { source, target, handler, tasks, knex } = backend;
            const { id, task } = await startMove();
            await runUntil(task, "catchUp");
            await driver.run("createEntry", { tenant: MOVED, storage: source, id: "late" });
            const notes = "webiny_tenant_copied_records";
            await knex.schema.renameTable(notes, "elsewhere");

            expect((await tasks.run(handler, task, { onWait: () => passTime(1) })).status).toBe(
                "error"
            );

            const failed = await driver.findMove(MOVED);
            expect(failed).toMatchObject({ id, status: "failed" });
            expect(failed.error.message).toContain(notes);
            expect(await getDataSync()).toEqual({ id, status: "failed" });
            expect(await where()).toBe(target);
            expect((await driver.move(MOVED, target)).error.code).toBe(
                "TenantManager/Storage/NotMoveTarget"
            );

            await knex.schema.renameTable("elsewhere", notes);
            passTime(1);
            const { data: again } = await driver.retry(MOVED, id);
            expect(again).toMatchObject({ id, status: "running", error: null });
            expect(await getDataSync()).toEqual({ id, status: "running" });
            expect((await runToEnd(tasks.takeLast())).status).toBe("done");
            expect(await getDataSync()).toEqual({ id, status: "finished" });
            const articles = [...ARTICLES, "late"];
            expect(await read(target, articles)).toEqual(await read(source, articles));
        });

        it("can be tried again once its task was silent for 20 minutes, which stops the old task", async () => {
            const { source, target, handler, tasks } = backend;
            const { id: crashedId, task: oldTask } = await startMove();
            await runUntil(oldTask, "copy");

            passTime(19);
            expect((await driver.findMove(MOVED)).status).toBe("running");
            expect((await driver.retry(MOVED, crashedId)).error.code).toBe(
                "TenantManager/TenantMove/NotRetryable"
            );

            passTime(2);
            expect(await driver.findMove(MOVED)).toMatchObject({
                status: "failed",
                error: { code: "TenantManager/TenantMove/Stopped" }
            });
            await driver.run("edit", { tenant: MOVED });
            await driver.run("editData", { tenant: MOVED });
            const { data: again } = await driver.retry(MOVED, crashedId);
            const newTask = tasks.takeLast();
            await tasks.runOnce(handler, newTask);

            // The old one wakes up after all.
            expect(await tasks.runOnce(handler, oldTask)).toBe("done");
            expect((await driver.findMove(MOVED)).id).toBe(again.id);

            expect((await runToEnd(newTask)).status).toBe("done");
            expect(await read(target)).toEqual(await read(source));
        });

        it("is forgotten with a deleted tenant, and its task stops", async () => {
            const { handler, tasks } = backend;
            const { id, task } = await startMove();
            await tasks.runOnce(handler, task);

            expect((await driver.deleteTenant(MOVED)).error).toBeNull();

            expect(await tasks.runOnce(handler, task)).toBe("done");
            expect((await driver.getMove(MOVED)).error.code).toBe(
                "TenantManager/TenantMove/NotFound"
            );
            expect((await driver.listMoves(PAGE_OF_TENANTS)).data).toEqual([]);
            await driver.createTenant(MOVED, backend.source);
            const { error } = await driver.retry(MOVED, id);
            expect(error.code).toBe("TenantManager/TenantMove/NotLatest");
        });
    });
};
