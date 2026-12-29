import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { TenantStorageRuns } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { TaskClaim } from "~/domain/TaskClaim.js";
import { TaskRecoveries } from "~/domain/TaskRecoveries.js";
import { ProcessOwner } from "@webiny/api-kernel-core";
import { ClaimedStorageRuns } from "~/claim/ClaimedStorageRuns.js";
import { KeyValueTaskClaim } from "~/claim/KeyValueTaskClaim.js";
import { KeyValueTaskRecoveries } from "~/claim/KeyValueTaskRecoveries.js";
import { RandomProcessOwner } from "@webiny/api-kernel-core";
import { createMemoryKeyValueStore } from "./helpers/createMemoryKeyValueStore.js";

const TTL_MS = 60_000;
const target = { tenant: "root", taskId: "task-1" };
const run = { ...target, storage: "pg-1" };

/*
 * Two processes sharing one store: each gets its own owner, as two servers would.
 */
const createProcesses = () => {
    const { store } = createMemoryKeyValueStore();

    const createProcess = () => {
        const container = new Container();
        container.registerInstance(GlobalKeyValueStore, store);
        container.register(RandomProcessOwner).inSingletonScope();
        container.register(KeyValueTaskClaim);
        container.register(KeyValueTaskRecoveries);
        container.register(ClaimedStorageRuns);
        return {
            claim: container.resolve(TaskClaim),
            recoveries: container.resolve(TaskRecoveries),
            storageRuns: container.resolve(TenantStorageRuns),
            owner: container.resolve(ProcessOwner)
        };
    };

    return { a: createProcess(), b: createProcess() };
};

afterEach(() => {
    vi.useRealTimers();
});

describe("KeyValueTaskClaim", () => {
    it("lets one process take a task", async () => {
        const { a, b } = createProcesses();

        expect(await a.claim.take(target, TTL_MS)).toBe(true);
        expect(await b.claim.take(target, TTL_MS)).toBe(false);
    });

    it("lets exactly one of several racing processes take a task", async () => {
        const { a, b } = createProcesses();

        const results = await Promise.all([
            a.claim.take(target, TTL_MS),
            b.claim.take(target, TTL_MS),
            a.claim.take(target, TTL_MS)
        ]);

        expect(results.filter(Boolean)).toHaveLength(1);
    });

    it("runs a task only under a claim of its own, or a free one", async () => {
        const { a, b } = createProcesses();
        await a.claim.take(target, TTL_MS);

        expect(await b.claim.startRun(run, TTL_MS)).toBe(false);
        expect(await a.claim.startRun(run, TTL_MS)).toBe(true);
        expect(await a.claim.keepRun(run, TTL_MS)).toBe(true);
        expect(await b.claim.keepRun(run, TTL_MS)).toBe(false);

        const other = { ...run, taskId: "task-2" };
        expect(await b.claim.startRun(other, TTL_MS)).toBe(true);
    });

    it("keeps the claim between two runs, and releases it with a run", async () => {
        const { a, b } = createProcesses();
        await a.claim.startRun(run, TTL_MS);
        expect(await a.claim.endRun(run, TTL_MS)).toBe(true);
        expect(await b.claim.take(target, TTL_MS)).toBe(false);

        await a.claim.startRun(run, TTL_MS);
        await a.claim.release(run);
        expect(await b.claim.take(target, TTL_MS)).toBe(true);
    });

    it("releases only its own claim", async () => {
        const { a, b } = createProcesses();
        await a.claim.take(target, TTL_MS);

        await b.claim.release(target);
        expect(await b.claim.take(target, TTL_MS)).toBe(false);

        await a.claim.release(target);
        expect(await b.claim.take(target, TTL_MS)).toBe(true);
    });

    // The owner died: it stopped extending, so the claim ran out and another process can take over.
    it("lets another process take a claim that expired", async () => {
        vi.useFakeTimers();
        const { a, b } = createProcesses();
        await a.claim.take(target, TTL_MS);

        vi.advanceTimersByTime(TTL_MS + 1);

        expect(await a.claim.startRun(run, TTL_MS)).toBe(true);
        await a.claim.release(run);
        expect(await b.claim.take(target, TTL_MS)).toBe(true);
    });

    it("gives every process its own owner", () => {
        const { a, b } = createProcesses();

        expect(a.owner.id).not.toBe(b.owner.id);
    });
});

describe("ClaimedStorageRuns", () => {
    it("finds only what is running on that storage right now", async () => {
        vi.useFakeTimers();
        const { a, b } = createProcesses();
        const isActive = async (tenant: string, storage: string) => {
            return (await b.storageRuns.hasActive(tenant, storage)).value;
        };
        await a.claim.take(target, TTL_MS);
        expect(await isActive("root", "pg-1")).toBe(false);

        await a.claim.startRun(run, TTL_MS);
        expect(await isActive("root", "pg-1")).toBe(true);
        expect(await isActive("root", "pg-2")).toBe(false);
        expect(await isActive("acme", "pg-1")).toBe(false);

        // Waiting for its next run, which can be on another storage.
        await a.claim.endRun(run, TTL_MS);
        expect(await isActive("root", "pg-1")).toBe(false);

        // Its process died.
        await a.claim.startRun(run, TTL_MS);
        vi.advanceTimersByTime(TTL_MS + 1);
        expect(await isActive("root", "pg-1")).toBe(false);
    });
});

describe("KeyValueTaskRecoveries", () => {
    const SAVED_ON = "2026-10-21T10:00:00.000Z";

    it("counts takeovers per task", async () => {
        const { a } = createProcesses();

        expect(await a.recoveries.record(target, SAVED_ON)).toBe(1);
        expect(await a.recoveries.record(target, SAVED_ON)).toBe(2);
        expect(await a.recoveries.record({ tenant: "root", taskId: "task-2" }, SAVED_ON)).toBe(1);
        expect(await a.recoveries.record({ tenant: "acme", taskId: "task-1" }, SAVED_ON)).toBe(1);
    });

    // The task saved between two takeovers, so it is making progress, not crashing in a loop.
    it("starts again from one when the task has saved since the last takeover", async () => {
        const { a } = createProcesses();
        await a.recoveries.record(target, SAVED_ON);
        await a.recoveries.record(target, SAVED_ON);

        expect(await a.recoveries.record(target, "2026-10-21T10:20:00.000Z")).toBe(1);
    });

    it("starts again from one a day after the last takeover", async () => {
        vi.useFakeTimers();
        const { a } = createProcesses();
        await a.recoveries.record(target, SAVED_ON);
        await a.recoveries.record(target, SAVED_ON);

        vi.advanceTimersByTime(86_400_001);

        expect(await a.recoveries.record(target, SAVED_ON)).toBe(1);
    });
});
