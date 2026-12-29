import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { CatchUpWait } from "~/domain/tenancy/CatchUpWait.js";
import { GlobalKeyValueStore } from "~/features/keyValueStore/index.js";
import { KeyNotFoundError } from "~/features/keyValueStore/index.js";
import { KeyValueConditionFailedError } from "~/features/keyValueStore/index.js";
import { TenantBeforeDeleteEvent } from "~/features/tenancy/DeleteTenant/events.js";
import { TenantBeforeDeleteEventHandler } from "~/features/tenancy/DeleteTenant/index.js";
import { TenantCatchUpRoundsFeature } from "~/features/tenancy/TenantCatchUpRounds/feature.js";
import { CatchUpProgressRepository } from "~/features/tenancy/TenantCatchUpRounds/index.js";
import { TenantCatchUpRounds } from "~/features/tenancy/TenantCatchUpRounds/index.js";
import { TenantStorageRuns } from "~/features/tenancy/TenantCatchUpRounds/index.js";
import { TenantCatchUp } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCatchUpTargetNotInUseError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyCheckpointNotUsableError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyFailedError } from "~/features/tenancy/TenantCopy/index.js";
import { TenantCopyGuard } from "~/features/tenancy/TenantCopy/index.js";
import type { Tenant } from "~/types/tenancy.js";

const MINUTE = 60_000;
const tenant = { id: "moved" } as Tenant;
const move = { tenantId: "moved", copyId: "copy-1", source: "old", target: "new" };
const CHANGED = { groups: { added: 1, changed: 0, deleted: 0, conflicts: 0 } };

const createStore = () => {
    const records = new Map<string, { value: unknown; collection?: string }>();
    const store = {
        get: async (key: string) => {
            const record = records.get(key);
            return record
                ? Result.ok(JSON.parse(JSON.stringify(record.value)))
                : Result.fail(new KeyNotFoundError(key));
        },
        set: async (key, value, { collection, condition } = {}) => {
            if (condition?.exists && !records.has(key)) {
                return Result.fail(new KeyValueConditionFailedError(key));
            }
            records.set(key, { value, collection });
            return Result.ok();
        },
        delete: async (key, { condition } = {}) => {
            if (condition && records.get(key)?.value !== condition.equals) {
                return Result.fail(new KeyValueConditionFailedError(key));
            }
            records.delete(key);
            return Result.ok();
        },
        list: async ({ collection }) => {
            const items = [...records]
                .filter(([, record]) => record.collection === collection)
                .map(([key, { value }]) => ({ key, value }));
            return Result.ok({ items, cursor: null });
        }
    } as GlobalKeyValueStore.Interface;
    return { store, records };
};

describe("TenantCatchUpRounds", () => {
    let container: Container;
    let records: ReturnType<typeof createStore>["records"];
    let rounds: TenantCatchUpRounds.Interface;
    let repository: CatchUpProgressRepository.Interface;
    let isSwitched: boolean;
    let isOldTaskRunning: boolean;
    /* What the next rounds find. Nothing once it's empty. */
    let changes: TenantCatchUp.Report["changes"][];
    let failures: TenantCatchUp.Error[];
    let finished: string[];
    /* Where each call of a round went on. */
    let startedFrom: (TenantCatchUp.Checkpoint | undefined)[];

    const run = async (params: Partial<TenantCatchUpRounds.RunParams> = {}) => {
        return rounds.run({ tenant, copyId: "copy-1", ...params });
    };
    const passTime = (ms: number) => vi.advanceTimersByTime(ms);

    beforeEach(() => {
        vi.useFakeTimers();
        isSwitched = true;
        isOldTaskRunning = false;
        changes = [];
        failures = [];
        finished = [];
        startedFrom = [];

        container = new Container();
        const memory = createStore();
        records = memory.records;
        container.registerInstance(GlobalKeyValueStore, memory.store);
        container.registerInstance(TenantCopyGuard, {
            assertInUse: async () => {
                return isSwitched
                    ? Result.ok()
                    : Result.fail(new TenantCatchUpTargetNotInUseError("new", "moved"));
            }
        } as unknown as TenantCopyGuard.Interface);
        container.registerInstance(TenantCatchUp, {
            runRound: async ({ from, afterBatch }) => {
                startedFrom.push(from);
                const failure = failures.shift();
                if (failure) {
                    return Result.fail(failure);
                }
                const checkpoint = { round: 1, phase: "changes" as const, place: null };
                if ((await afterBatch!(checkpoint)) === "stop") {
                    return Result.ok({ checkpoint, report: null });
                }
                const conflicts = { count: 0, first: [] };
                const report = { round: 1, changes: changes.shift() ?? {}, conflicts };
                return Result.ok({ checkpoint: null, report });
            },
            finish: async ({ copyId }) => {
                finished.push(copyId);
                return Result.ok();
            }
        });
        container.registerInstance(TenantStorageRuns, {
            hasActive: async (_, storage) => Result.ok(isOldTaskRunning && storage === "old")
        });
        TenantCatchUpRoundsFeature.register(container);
        rounds = container.resolve(TenantCatchUpRounds);
        repository = container.resolve(CatchUpProgressRepository);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("repeats rounds until old work must have ended and one finds nothing", async () => {
        await rounds.begin(move);
        changes = [CHANGED];
        const startedAt = new Date().toISOString();

        expect((await run()).value).toMatchObject({
            status: "waiting",
            seconds: 30,
            report: { changes: CHANGED, startedOn: startedAt, finishedOn: startedAt }
        });
        // Too early for the next one.
        passTime(10_000);
        expect((await run()).value).toEqual({ status: "waiting", seconds: 20, report: null });
        expect(startedFrom).toHaveLength(1);

        const progress = (await repository.get("moved")).value!;
        expect(progress.lastRound).toEqual({ startedOn: startedAt, finishedOn: startedAt });

        // Nothing new, but a function that started before the switch can still write.
        passTime(14 * MINUTE);
        expect((await run()).value).toMatchObject({ status: "waiting", report: { changes: {} } });

        passTime(2 * MINUTE);
        changes = [CHANGED];
        expect((await run()).value.status).toBe("waiting");
        passTime(MINUTE);
        expect((await run()).value).toMatchObject({ status: "finished", report: { changes: {} } });
        expect(finished).toEqual(["copy-1"]);
        expect(records.size).toBe(0);

        // Whoever called it couldn't save that.
        expect((await run()).value).toEqual({ status: "finished", report: null });
    });

    it("isn't done while a task from before the switch is still running", async () => {
        await rounds.begin(move);
        isOldTaskRunning = true;
        await run();
        passTime(60 * MINUTE);
        expect((await run()).value.status).toBe("waiting");

        isOldTaskRunning = false;
        passTime(MINUTE);
        expect((await run()).value.status).toBe("finished");
    });

    it("goes on with a round that was paused, or that failed", async () => {
        await rounds.begin(move);
        expect((await run({ afterBatch: async () => "stop" })).value).toEqual({ status: "paused" });
        failures = [new TenantCopyFailedError(new Error("offline"))];
        expect((await run()).error.message).toBe("offline");
        expect((await run()).value.status).toBe("waiting");

        const checkpoint = { round: 1, phase: "changes", place: null };
        expect(startedFrom).toEqual([undefined, checkpoint, checkpoint]);
    });

    it("replaces a round that can't go on", async () => {
        await rounds.begin(move);
        await run({ afterBatch: async () => "stop" });
        failures = [new TenantCopyCheckpointNotUsableError("groups")];
        expect((await run()).value).toEqual({ status: "paused" });
        expect((await run()).value.status).toBe("waiting");
        expect(startedFrom.at(-1)).toBeUndefined();
    });

    it("doesn't count the time before the tenant was switched", async () => {
        await rounds.begin(move);
        isSwitched = false;
        expect((await run()).error).toBeInstanceOf(TenantCatchUpTargetNotInUseError);
        expect(startedFrom).toEqual([]);

        passTime(60 * MINUTE);
        isSwitched = true;
        expect((await run()).value.status).toBe("waiting");
    });

    it("refuses another move than the one that began", async () => {
        await rounds.begin(move);
        expect((await run({ copyId: "older" })).error.code).toBe("Tenancy/TenantCopy/NotCurrent");
    });

    it("leaves a later move alone when a call of an earlier one is late", async () => {
        await rounds.begin(move);
        const earlier = (await repository.get("moved")).value!;
        await rounds.begin({ ...move, copyId: "copy-2", source: "new", target: "newest" });
        const later = (await repository.get("moved")).value!;
        expect(later.copyId).toBe("copy-2");

        await repository.save(earlier.startRound(new Date(), false));
        expect((await repository.get("moved")).value!.toData()).toEqual(later.toData());
        expect((await repository.forget("moved", earlier)).isOk()).toBe(true);
        expect((await repository.get("moved")).value!.toData()).toEqual(later.toData());
    });

    it("doesn't bring back a move that was forgotten during a round", async () => {
        await rounds.begin(move);
        const progress = (await repository.get("moved")).value!;
        await repository.forget("moved", progress);
        expect((await repository.save(progress)).isFail()).toBe(true);
        expect(records.size).toBe(0);
        // Safe to repeat.
        expect((await repository.forget("moved", progress)).isOk()).toBe(true);
    });

    it("counts what waits for a round that hasn't finished", async () => {
        await rounds.begin(move);
        const count = async () => {
            const progress = (await repository.get("moved")).value!;
            return (await repository.countWaiting(progress)).value;
        };
        const wait = async (workId: string) => {
            const progress = (await repository.get("moved")).value!;
            await repository.saveWait(progress, workId, CatchUpWait.start(new Date()));
        };
        await wait("task:1");
        await wait("task:2");
        expect(await count()).toBe(2);

        passTime(MINUTE);
        await run();
        await wait("task:3");
        expect(await count()).toBe(1);
    });

    it("forgets a deleted tenant, and everything that waits for it", async () => {
        await rounds.begin(move);
        const progress = (await repository.get("moved")).value!;
        await repository.saveWait(progress, "task:1", CatchUpWait.start(new Date()));
        expect((await repository.getWait(progress, "task:1")).value).not.toBeNull();
        expect(records.size).toBe(3);

        const [handler] = container.resolveAll(TenantBeforeDeleteEventHandler);
        await handler.handle(new TenantBeforeDeleteEvent({ tenant }));

        expect(records.size).toBe(0);
    });
});
