import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import type { Constructor } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ActivityRecord } from "~/api/domain/ActivityRecord.js";
import { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import { ActivityRecordReadError } from "~/api/domain/ActivityRecordReadError.js";
import { ActivitySummarySweepStalledError } from "~/api/domain/ActivitySummarySweepStalledError.js";
import { FindStaleActivityRecordsUseCase } from "~/api/features/activityRecords/FindStaleActivityRecords/index.js";
import { SettleActivitySummaryUseCase } from "~/api/features/activityRecords/SettleActivitySummary/index.js";
import { DEFAULT_ACTIVITY_SUMMARY_CONFIG } from "~/api/features/summariseActivity/DefaultActivitySummaryConfig.js";
import { SweepStaleSummaryValuesTask } from "~/api/features/summariseActivity/SweepStaleSummaryValuesTask.js";
import type { ISweepStaleSummaryValuesInput } from "~/api/features/summariseActivity/SweepStaleSummaryValuesTask.js";
import { ActivitySummaryConfig } from "~/api/features/summariseActivity/index.js";
import { FakeTaskController } from "../../support/FakeTaskController.js";
import type { FakeTaskControllerOptions } from "../../support/FakeTaskController.js";

/*
 * The sweep is what actually bounds how long content values stay on a record: the job's own cleanup
 * doesn't run after a Lambda timeout, or for a task that never starts.
 */

const staleRecord = (id: string): ActivityRecord => {
    return ActivityRecord.fromStored({
        id,
        targetType: "cms-entry",
        targetId: "abc",
        revision: "abc#0001",
        timestamp: "2026-09-10T10:00:00.000Z",
        actor: { id: "u-1", type: "admin", displayName: "Ada" },
        action: "entry.update",
        source: "admin",
        correlationId: "c1",
        changeset: [],
        truncated: false,
        summaryState: {
            values: [{ path: "body", label: "Body", before: "a", after: "b" }],
            valuesWrittenOn: "2020-01-01T00:00:00.000Z"
        }
    });
};

interface Page {
    records: ActivityRecord[];
    cursor: string | null;
}

/** The end of the data: nothing here, and nowhere left to go. */
const END: Page = { records: [], cursor: null };

interface HarnessOptions {
    /** Served in order; the last one repeats if the sweep keeps asking. */
    pages?: Page[];
    findFails?: boolean;
    settleFails?: boolean;
}

const harness = (options: HarnessOptions = {}) => {
    const container = new Container();
    const pages = options.pages ?? [END];
    let call = 0;

    const findStale = vi.fn(async (_params: FindStaleActivityRecordsUseCase.Params) => {
        if (options.findFails) {
            return Result.fail(new ActivityRecordReadError(new Error("read failed")));
        }
        const page = pages[Math.min(call, pages.length - 1)]!;
        call++;
        return Result.ok(page);
    });
    const settle = vi.fn(async (_params: SettleActivitySummaryUseCase.Params) => {
        if (options.settleFails) {
            return Result.fail(new ActivityRecordPersistenceError(new Error("write failed")));
        }
        return Result.ok();
    });

    container.registerInstance(FindStaleActivityRecordsUseCase, { execute: findStale } as never);
    container.registerInstance(SettleActivitySummaryUseCase, { execute: settle } as never);
    container.registerInstance(ActivitySummaryConfig, DEFAULT_ACTIVITY_SUMMARY_CONFIG);
    container.register(SweepStaleSummaryValuesTask);

    const definition = container.resolve(TaskDefinition);
    const handlerClass = definition.handler as Constructor<TaskHandler.Interface>;

    return { handler: container.resolveImplementation(handlerClass), findStale, settle };
};

const run = async (
    options: HarnessOptions,
    input: ISweepStaleSummaryValuesInput = {},
    controllerOptions: FakeTaskControllerOptions = {}
) => {
    const built = harness(options);
    const controller = new FakeTaskController(controllerOptions);

    await built.handler.run({ input, controller: controller.controller } as never);

    return { ...built, calls: controller.calls };
};

describe("clearing", () => {
    it("records abandoned, and never a summary", async () => {
        // So a project whose jobs never run can be told apart from one where nothing qualified.
        const { settle } = await run({
            pages: [{ records: [staleRecord("r1")], cursor: "c1" }, END]
        });

        expect(settle).toHaveBeenCalledWith({ recordId: "r1", reason: "abandoned" });
    });

    it("clears across several pages and counts the whole sweep", async () => {
        const { calls } = await run({
            pages: [
                { records: [staleRecord("r1"), staleRecord("r2")], cursor: "c1" },
                { records: [staleRecord("r3")], cursor: "c2" },
                END
            ]
        });

        expect(calls.done.mock.calls[0]![1]).toEqual({ cleared: 3 });
    });

    it("clears the last batch before calling the sweep done", async () => {
        // The end of the data arriving with records to clear. Stopping at the null cursor first
        // would drop the final batch on every sweep.
        const { settle, calls } = await run({
            pages: [{ records: [staleRecord("r1")], cursor: null }]
        });

        expect(settle).toHaveBeenCalledWith({ recordId: "r1", reason: "abandoned" });
        expect(calls.done.mock.calls[0]![1]).toEqual({ cleared: 1 });
    });
});

describe("walking all the records", () => {
    it("finishes only when the cursor runs out, not when a page comes back empty", async () => {
        // "Nothing this far in" is not "nothing left".
        const { findStale, calls } = await run({
            pages: [
                { records: [], cursor: "c1" },
                { records: [], cursor: "c2" },
                { records: [staleRecord("r1")], cursor: "c3" },
                END
            ]
        });

        expect(findStale).toHaveBeenCalledTimes(4);
        expect(calls.done.mock.calls[0]![1]).toEqual({ cleared: 1 });
    });

    it("carries the cursor forward rather than starting over", async () => {
        const { findStale } = await run({ pages: [{ records: [], cursor: "c1" }, END] });

        expect(findStale.mock.calls[0]![0].after).toBeNull();
        expect(findStale.mock.calls[1]![0].after).toBe("c1");
    });

    it("resumes where the previous run stopped", async () => {
        const { findStale } = await run({ pages: [END] }, { scanFrom: "somewhere" });

        expect(findStale.mock.calls[0]![0].after).toBe("somewhere");
    });

    it("hands the cursor and the running total to its continuation", async () => {
        const { calls } = await run(
            { pages: [{ records: [staleRecord("r1")], cursor: "c1" }] },
            { clearedSoFar: 10 },
            { timeoutAfter: 1 }
        );

        expect(calls.continue.mock.calls[0]![0]).toEqual({ clearedSoFar: 11, scanFrom: "c1" });
    });
});

describe("stall detection", () => {
    it("stops rather than reading the same batch again when none of it clears", async () => {
        const { findStale, calls } = await run({
            pages: [{ records: [staleRecord("r1")], cursor: "c1" }],
            settleFails: true
        });

        expect(calls.error.mock.calls[0]![0]).toBeInstanceOf(ActivitySummarySweepStalledError);
        // One read, and no second page: moving past records it couldn't clear would report success
        // having left content values behind.
        expect(findStale).toHaveBeenCalledTimes(1);
        expect(calls.done).not.toHaveBeenCalled();
        expect(calls.continue).not.toHaveBeenCalled();
    });

    it("reports a failed read rather than treating it as an empty sweep", async () => {
        const { calls } = await run({ findFails: true });

        expect(calls.error).toHaveBeenCalled();
        expect(calls.done).not.toHaveBeenCalled();
    });
});

describe("the threshold", () => {
    it("asks for values older than the configured age", async () => {
        const before = Date.now();
        const { findStale } = await run({ pages: [END] });

        const asked = new Date(findStale.mock.calls[0]![0].writtenBefore).getTime();
        const expected = before - DEFAULT_ACTIVITY_SUMMARY_CONFIG.sweepThresholdMs;

        expect(Math.abs(asked - expected)).toBeLessThan(1000);
    });

    it("is comfortably longer than a job can live", () => {
        // The dispatch delay plus one run of the background-task Lambda, which times out at 900
        // seconds. The job gets one run, so no continuations.
        const worstCaseMs = DEFAULT_ACTIVITY_SUMMARY_CONFIG.dispatchDelaySeconds * 1000 + 900_000;

        expect(DEFAULT_ACTIVITY_SUMMARY_CONFIG.sweepThresholdMs).toBeGreaterThan(worstCaseMs * 3);
    });
});

describe("the definition", () => {
    it("is private, self-cleaning, and has room to continue", () => {
        const container = new Container();
        container.register(SweepStaleSummaryValuesTask);
        const definition = container.resolve(TaskDefinition);

        expect(definition).toMatchObject({
            id: "activityLogSweepStaleValues",
            isPrivate: true,
            databaseLogs: false,
            selfCleanup: "always"
        });
        expect(definition.maxIterations).toBeGreaterThan(1);
    });
});
