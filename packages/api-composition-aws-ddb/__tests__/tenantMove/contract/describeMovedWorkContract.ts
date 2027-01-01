import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createGraphql } from "../../tenantStorages/pgTenantStorage.js";
import type { MoveBackend } from "./MoveBackend.js";
import type { LambdaSchedules } from "./LambdaSchedules.js";
import { MoveDriver } from "./MoveDriver.js";
import type { MovedWorkProbe } from "./movedWorkProbe.js";

const MOVED = "moved";

export interface MovedWorkBackend extends MoveBackend {
    schedules: LambdaSchedules;
    hooks: MovedWorkProbe["hooks"];
}

/* Background tasks and scheduled actions of a tenant that is moved while they're at work, on Lambda. */
export const describeMovedWorkContract = (
    name: string,
    start: () => Promise<MovedWorkBackend>
): void => {
    describe(`the work of a tenant that is being moved: ${name}`, () => {
        let backend: MovedWorkBackend;
        let driver: MoveDriver;

        const inTenant = (action: string, args: object = {}) => {
            return driver.run(action, { tenant: MOVED, ...args });
        };
        const inRoot = (action: string, args: object = {}) => {
            return driver.run(action, { tenant: "root", id: MOVED, ...args });
        };
        const copy = () => {
            const { source, target } = backend;
            return driver.run("copy", { tenant: MOVED, source, target });
        };
        const switchTenant = async () => {
            const { source, target } = backend;
            await inRoot("beginCatchUp", { source, target });
            const settings = { storage: target };
            await driver.run("setTenant", { tenant: MOVED, settings });
        };
        const startTask = async (prefix: string, items: number) => {
            const id: string = await inTenant("startTask", { prefix, items });
            const event = { ...backend.tasks.takeLast(), tenant: MOVED };
            const run = () => backend.tasks.runOnce(backend.handler, event);
            return { id, run };
        };
        const nextRound = async () => {
            await inRoot("passTime", { seconds: 60 });
            return inRoot("runRound");
        };
        /* All articles whose id starts with this, on the new storage. */
        const listWritten = async (prefix: string): Promise<string[]> => {
            const { latest } = await inTenant("list", { storage: backend.target });
            return latest.filter((id: string) => id.startsWith(prefix));
        };
        const isPublished = async (id: string) => {
            const { published } = await inTenant("list", { storage: backend.target });
            return published.includes(`${id}#0001`);
        };

        beforeEach(async () => {
            backend = await start();
            const graphql = createGraphql(backend.handler);
            driver = new MoveDriver((query, variables) => graphql("root", query, variables));
            await driver.createTenant(MOVED, backend.source);
            await inTenant("write");
        });

        afterEach(async () => {
            vi.useRealTimers();
            await backend.close();
        });

        it("finishes a task on the new storage that was in the middle of a run at the switch", async () => {
            const { hooks } = backend;
            const { id, run } = await startTask("item", 5);
            expect(await run()).toBe("continue");
            await copy();
            expect(await run()).toBe("continue");

            hooks.duringRun = async () => {
                hooks.duringRun = null;
                await switchTenant();
                // It has all that was there, but the run goes on on the old storage.
                expect((await inRoot("runRound")).status).toBe("waiting");
            };
            expect(await run()).toBe("continue");
            expect(await listWritten("item")).toEqual([
                "item-1#0001",
                "item-2#0001",
                "item-3#0001"
            ]);

            // What the run did after that round isn't here yet.
            expect(await run()).toBe("continue");
            expect(await run()).toBe("continue");
            expect(await listWritten("item")).toHaveLength(3);

            const { status, report } = await nextRound();
            expect(status).toBe("waiting");
            expect(report.conflicts).toEqual({ count: 0, first: [] });

            expect(await run()).toBe("continue");
            expect(await run()).toBe("done");
            expect(await listWritten("item")).toEqual([
                "item-1#0001",
                "item-2#0001",
                "item-3#0001",
                "item-3-late#0001",
                "item-4#0001",
                "item-5#0001"
            ]);
            expect(await inTenant("getTask", { id })).toEqual({
                taskStatus: "success",
                iterations: 5,
                logs: ["Wrote 1.", "Wrote 2.", "Wrote 3.", "Wrote 4.", "Wrote 5."]
            });
            // The old storage has it as it was when it left.
            const old = await inTenant("getTask", { id, storage: backend.source });
            expect(old).toMatchObject({ taskStatus: "running", iterations: 3 });

            // Nothing of it comes back with a later round.
            const { report: last } = await nextRound();
            expect(last).toMatchObject({ changes: {}, conflicts: { count: 0 } });
            expect((await inTenant("getTask", { id })).taskStatus).toBe("success");
        });

        it("holds a task back when root moves the tenant, and shows that it waits", async () => {
            const { handler, tasks, target } = backend;
            const { id, run } = await startTask("item", 3);
            expect(await run()).toBe("continue");
            const { error } = await driver.move(MOVED, target);
            expect(error).toBeNull();
            const move = tasks.takeLast();
            const until = async () => (await driver.getStep(MOVED)) === "catchUp";
            await tasks.run(handler, move, { until });
            const countWaiting = async () => (await driver.getMove(MOVED)).data.waitingTasks;
            expect(await countWaiting()).toBe(0);

            expect(await run()).toBe("continue");
            expect(await countWaiting()).toBe(1);
            expect(await listWritten("item")).toEqual(["item-1#0001"]);

            await tasks.run(handler, move, {
                onWait: async () => {
                    const { move, catchesUpUntil } = (await driver.getMove(MOVED)).data;
                    expect(Date.parse(catchesUpUntil)).toBeGreaterThan(
                        Date.parse(move.switchedOn) + 15 * 60_000
                    );
                    vi.setSystemTime(Date.now() + 9 * 60_000);
                    await run();
                }
            });
            expect((await driver.findMove(MOVED)).status).toBe("finished");
            expect(await countWaiting()).toBe(0);
            while ((await run()) === "continue") {
                expect((await inTenant("getTask", { id })).iterations).toBeLessThan(4);
            }
            expect(await listWritten("item")).toHaveLength(3);
            expect(await inTenant("getTask", { id })).toMatchObject({
                taskStatus: "success",
                iterations: 3
            });
        });

        it("runs a task at once that was started after the first round began", async () => {
            await copy();
            await switchTenant();
            await inRoot("runRound");
            await inRoot("passTime", { seconds: 60 });
            const { run } = await startTask("new", 2);
            expect(await run()).toBe("continue");
            expect(await run()).toBe("done");
            expect(await listWritten("new")).toEqual(["new-1#0001", "new-2#0001"]);
        });

        it("runs a task that an old run started after the switch, once it has arrived", async () => {
            const { hooks, source } = backend;
            const { run } = await startTask("parent", 1);
            await copy();
            let child: Awaited<ReturnType<typeof startTask>>;
            hooks.duringRun = async () => {
                hooks.duringRun = null;
                await switchTenant();
                await inRoot("runRound");
                const id: string = await inTenant("startTask", {
                    storage: source,
                    prefix: "child",
                    items: 1
                });
                const event = { ...backend.tasks.takeLast(), tenant: MOVED };
                child = { id, run: () => backend.tasks.runOnce(backend.handler, event) };
                expect(await child.run()).toBe("continue");
            };
            expect(await run()).toBe("done");

            await nextRound();
            expect(await child!.run()).toBe("done");
            expect(await listWritten("child")).toEqual(["child-1#0001"]);
        });

        it("ends the rounds when nothing can write to the old storage any more", async () => {
            const { knex } = backend;
            const { run } = await startTask("item", 2);
            await run();
            await copy();
            await switchTenant();
            expect((await inRoot("runRound")).status).toBe("waiting");
            expect(await run()).toBe("continue");
            expect((await nextRound()).status).toBe("waiting");

            // The last thing that still wrote there.
            await inTenant("createEntry", { storage: backend.source, id: "last" });
            await inRoot("passTime", { seconds: 15 * 60 });
            const last = await inRoot("runRound");
            expect(last).toMatchObject({
                status: "waiting",
                report: { changes: { "cms/entries": { added: 1 } } }
            });
            expect(await nextRound()).toMatchObject({
                status: "finished",
                report: { changes: {} }
            });

            expect(await inRoot("getProgress")).toBeNull();
            const notes = knex("webiny_tenant_copied_records").where({ tenant: MOVED });
            expect(await notes).toEqual([]);
            expect(await run()).toBe("done");
            expect(await listWritten("last")).toEqual(["last#0001"]);
        });

        it("publishes what was scheduled during the copy, after the first round", async () => {
            const { handler, schedules } = backend;
            await copy();
            const id: string = await inTenant("schedulePublish", { id: "plain", inMs: 3_600_000 });
            await switchTenant();

            await schedules.fire(handler, id);
            expect(schedules.has(id)).toBe(true);
            expect(await isPublished("plain")).toBe(false);

            await inRoot("runRound");
            const fired = await schedules.fire(handler, id);
            expect(fired.waitingSince).toBeDefined();
            expect(await isPublished("plain")).toBe(true);
            expect(schedules.has(id)).toBe(false);
        });

        it("doesn't publish again what was published on the old storage after it was copied", async () => {
            const { handler, schedules } = backend;
            const id: string = await inTenant("schedulePublish", { id: "plain", inMs: 3_600_000 });
            await copy();
            const payload = await schedules.fire(handler, id);
            await inTenant("unpublish", { id: "plain" });
            await switchTenant();

            // A server looks for actions that are due on the new storage, which still has it.
            await schedules.send(handler, payload);
            expect(schedules.has(id)).toBe(true);
            await inRoot("runRound");
            await schedules.fire(handler, id);

            expect(await isPublished("plain")).toBe(false);
            expect(schedules.has(id)).toBe(false);
        });
    });
};
