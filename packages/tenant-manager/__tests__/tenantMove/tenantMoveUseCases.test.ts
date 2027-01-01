import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { CatchUpProgress } from "@webiny/api-core/domain/tenancy/CatchUpProgress.js";
import { CatchUpWait } from "@webiny/api-core/domain/tenancy/CatchUpWait.js";
import { MoveHarness } from "./MoveHarness.js";
import { TENANT } from "./MoveHarness.js";

const RUNNING = "TenantManager/TenantMove/Running";
const NOT_LATEST = "TenantManager/TenantMove/NotLatest";
const NOT_RETRYABLE = "TenantManager/TenantMove/NotRetryable";

describe("Tenant manager: starting, canceling and following a move", () => {
    let harness: MoveHarness;

    const later = (minutes: number) => vi.setSystemTime(Date.now() + minutes * 60_000);
    const startMove = async () => (await harness.start()).value;
    /* Runs the task until it gives up. */
    const failWith = async (part: string) => {
        harness.broken.add(part);
        while ((await harness.run()).isOk()) {
            expect((await harness.describe()).status).toBe("running");
        }
        harness.broken.clear();
    };

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        harness = new MoveHarness();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("starts one move at a time", async () => {
        const move = await startMove();
        expect(move).toMatchObject({
            tenantId: TENANT,
            source: "default",
            target: "pg",
            status: "running",
            steps: [{ name: "check" }]
        });
        expect((await harness.start()).error.code).toBe(RUNNING);

        await harness.run();
        expect((await harness.start("other-pg")).error.code).toBe(RUNNING);
        await harness.runToEnd();
        expect((await harness.start("other-pg")).value.source).toBe("pg");
        expect(harness.tasks).toHaveLength(2);
    });

    it("doesn't start for a tenant that isn't installed", async () => {
        harness.isInstalled = false;

        expect((await harness.start()).error.code).toBe("TenantManager/Tenant/NotMovable");
        expect((await harness.moves.getLatest(TENANT)).value).toBeNull();
    });

    it("says that a move failed whose task couldn't be started", async () => {
        harness.broken.add("start task");

        expect((await harness.start()).error.code).toBe("TenantManager/TenantMove/NotStarted");

        expect(await harness.describe()).toMatchObject({
            status: "failed",
            error: { message: "The move could not be started: start task failed." }
        });
        harness.broken.clear();
        expect((await harness.start()).isOk()).toBe(true);
    });

    it("cancels only the tenant's latest move, once", async () => {
        const first = await startMove();
        later(1);

        const canceled = await harness.cancel(first.id);

        expect(canceled.value).toMatchObject({ id: first.id, status: "canceled" });
        expect(canceled.value.finishedOn).toBe(new Date().toISOString());
        const ended = await harness.cancel(first.id);
        expect(ended.error.message).toContain("has ended");
        expect((await harness.retry(first.id)).error.code).toBe(NOT_RETRYABLE);
        await startMove();
        expect((await harness.cancel(first.id)).error.code).toBe(NOT_LATEST);
        expect((await harness.describe()).status).toBe("running");
    });

    it("starts a new move when one that failed before the switch is tried again", async () => {
        const failed = await startMove();
        expect((await harness.retry(failed.id)).error.code).toBe(NOT_RETRYABLE);
        await failWith("copy 2");

        const { value: again } = await harness.retry(failed.id);

        expect(again).toMatchObject({ target: "pg", status: "running", copied: [] });
        expect(again.id).not.toBe(failed.id);
        harness.done = [];
        await harness.runToEnd();
        expect(harness.done[0]).toBe("users 1");
        expect((await harness.describe()).status).toBe("finished");
        expect((await harness.retry(failed.id)).error.code).toBe(NOT_LATEST);
    });

    it("goes on with a move that failed after the switch, and starts no other one", async () => {
        const { id } = await startMove();
        await failWith("round");
        expect((await harness.start("other-pg")).error.code).toBe(
            "TenantManager/TenantMove/NotFinished"
        );
        later(1);
        const [oldTask] = harness.tasks;

        const { value: again } = await harness.retry(id);

        expect(again).toMatchObject({ id, status: "running", error: null, finishedOn: null });
        expect(again.requestedOn).toBe(new Date().toISOString());
        expect((await harness.retry(id)).error.code).toBe(NOT_RETRYABLE);
        harness.done = [];
        // The earlier task may do nothing more.
        expect((await harness.run(oldTask.run)).value).toEqual({ status: "ended" });
        expect(harness.done).toEqual([]);
        await harness.runToEnd();
        expect(harness.done).toEqual(["round"]);
        expect(await harness.describe()).toMatchObject({ id, status: "finished", error: null });
    });

    it("finds out where the tenant runs when a move stopped in the middle of the switch", async () => {
        const { id } = await startMove();
        await failWith("change entry");
        expect(harness.recorded).toBe("pg");
        expect((await harness.start()).error.code).toBe("TenantManager/TenantMove/NotFinished");

        expect((await harness.retry(id)).value.id).toBe(id);
        await harness.runToEnd();

        expect(harness.entry.storage).toBe("pg");
        expect((await harness.describe()).status).toBe("finished");
    });

    it("takes over from a task that was silent for 20 minutes, on both sides of the switch", async () => {
        const crashed = await startMove();
        later(21);
        expect(await harness.describe()).toMatchObject({
            status: "failed",
            error: { code: "TenantManager/TenantMove/Stopped" }
        });
        const { value: second } = await harness.retry(crashed.id);
        expect(second.id).not.toBe(crashed.id);
        expect((await harness.run(harness.tasks[0].run)).value).toEqual({ status: "ended" });

        await harness.run();
        later(21);
        expect((await harness.retry(second.id)).value.id).toBe(second.id);
        expect((await harness.run(harness.tasks[1].run)).value).toEqual({ status: "ended" });
        await harness.runToEnd();
        expect((await harness.describe()).status).toBe("finished");
    });

    it("counts the tenant's tasks that wait, for as long as this move carries over", async () => {
        const { id } = await startMove();
        expect((await harness.get()).value).toMatchObject({ move: { id }, waitingTasks: 0 });
        const setProgress = async (copyId: string) => {
            const { progress } = harness;
            const begun = CatchUpProgress.begin({ copyId, source: "default", target: "pg" });
            expect((await progress.begin(TENANT, begun)).isOk()).toBe(true);
            await progress.saveWait(begun, "task:1", CatchUpWait.start(new Date()));
        };

        await setProgress("another-move");
        expect((await harness.get()).value.waitingTasks).toBe(0);
        await setProgress(id);
        expect((await harness.get()).value).toMatchObject({
            waitingTasks: 1,
            catchesUpUntil: null
        });
    });

    it("says until when it catches up at least, once the first round has started", async () => {
        const { id } = await startMove();
        const { progress } = harness;
        const begun = CatchUpProgress.begin({ copyId: id, source: "default", target: "pg" });
        await progress.begin(TENANT, begun);
        const now = new Date();

        expect((await progress.save(begun.startRound(now, false))).isOk()).toBe(true);

        expect((await harness.get()).value.catchesUpUntil).toBe(
            new Date(now.getTime() + 16 * 60_000).toISOString()
        );
    });

    it("lists each asked tenant's move once, for 100 tenants at most", async () => {
        await startMove();
        expect((await harness.get("never-moved")).error.code).toBe(
            "TenantManager/TenantMove/NotFound"
        );
        const listed = await harness.list([TENANT, "never-moved", TENANT]);
        expect(listed.value.map(move => move.tenantId)).toEqual([TENANT]);

        const tenantIds = Array.from({ length: 101 }, (_, index) => `tenant-${index}`);
        expect((await harness.list(tenantIds.slice(1))).isOk()).toBe(true);
        expect((await harness.list(tenantIds)).error.code).toBe(
            "TenantManager/TenantMove/TooManyRequested"
        );
    });
});
