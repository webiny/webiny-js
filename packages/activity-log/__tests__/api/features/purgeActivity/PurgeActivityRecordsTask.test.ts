import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import type { Constructor } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ActivityRecordPersistenceError } from "~/api/domain/ActivityRecordPersistenceError.js";
import { DeleteActivityRecordsUseCase } from "~/api/features/activityRecords/DeleteActivityRecords/index.js";
import { PurgeActivityRecordsTask } from "~/api/features/purgeActivity/PurgeActivityRecordsTask.js";
import type { IPurgeActivityRecordsInput } from "~/api/features/purgeActivity/PurgeActivityRecordsTask.js";

/*
 * The purge removes a bounded chunk per pass and must never spin: every pass finishes a batch of
 * targets, removes something, or stops.
 */

/** Mirrors the task's own batch size: how many targets share one delete call. */
const TARGETS_PER_CALL = 100;

type Progress = { finished: boolean; deleted: number };
type DeleteAll = (params: DeleteActivityRecordsUseCase.Params) => Promise<unknown>;

const idsFrom = (count: number) => Array.from({ length: count }, (_, i) => `id-${i}`);

const progress = (value: Progress) => Result.ok(value);

const buildTask = (deleteRecords: DeleteAll) => {
    const container = new Container();
    const deleteSpy = vi.fn(deleteRecords);

    container.registerInstance(DeleteActivityRecordsUseCase, {
        execute: deleteSpy
    } as never);
    container.register(PurgeActivityRecordsTask);

    // The runner builds a task the same way: the definition first, then only its handler.
    const definition = container.resolve(TaskDefinition);
    const handlerClass = definition.handler as Constructor<TaskHandler.Interface>;

    return { task: container.resolveImplementation(handlerClass), deleteRecords: deleteSpy };
};

const buildController = (options: { aborted?: boolean; timeoutAfter?: number } = {}) => {
    let timeoutChecks = 0;

    const calls = {
        done: vi.fn((message: string, output: unknown) => ({ kind: "done", message, output })),
        continue: vi.fn((input: unknown) => ({ kind: "continue", input })),
        error: vi.fn((error: unknown) => ({ kind: "error", error })),
        aborted: vi.fn(() => ({ kind: "aborted" }))
    };

    const controller = {
        runtime: {
            isAborted: () => options.aborted === true,
            isCloseToTimeout: () => {
                timeoutChecks++;
                if (options.timeoutAfter === undefined) {
                    return false;
                }
                return timeoutChecks > options.timeoutAfter;
            }
        },
        response: calls
    };

    return { controller, calls };
};

const run = async (
    task: TaskHandler.Interface,
    input: IPurgeActivityRecordsInput,
    controller: ReturnType<typeof buildController>["controller"]
) => {
    await task.run({ input, controller, definition: {} } as never);
};

const input: IPurgeActivityRecordsInput = { targetType: "cms-entry", targetIds: ["abc"] };

describe("PurgeActivityRecordsTask", () => {
    it("finishes when the repository reports the targets clear", async () => {
        const { task } = buildTask(async () => progress({ finished: true, deleted: 7 }));
        const { controller, calls } = buildController();

        await run(task, input, controller);

        expect(calls.done.mock.calls[0]![1]).toEqual({ deleted: 7 });
    });

    it("keeps going across chunks until the targets are clear", async () => {
        let call = 0;
        const { task } = buildTask(async () => {
            call++;
            if (call < 3) {
                return progress({ finished: false, deleted: 50 });
            }
            return progress({ finished: true, deleted: 10 });
        });
        const { controller, calls } = buildController();

        await run(task, input, controller);

        expect(call).toBe(3);
        expect(calls.done.mock.calls[0]![1]).toEqual({ deleted: 110 });
    });

    it("clears the targets of a bulk delete together, not one call per target", async () => {
        const { task, deleteRecords } = buildTask(async () => {
            return progress({ finished: true, deleted: 6 });
        });
        const { controller, calls } = buildController();

        await run(task, { targetType: "cms-entry", targetIds: ["a", "b", "c"] }, controller);

        expect(deleteRecords).toHaveBeenCalledTimes(1);
        expect(deleteRecords.mock.calls[0]![0]).toEqual({
            type: "cms-entry",
            ids: ["a", "b", "c"]
        });
        expect(calls.done.mock.calls[0]![1]).toEqual({ deleted: 6 });
    });

    it("splits a large bulk delete into bounded batches, in order", async () => {
        const ids = idsFrom(TARGETS_PER_CALL * 2 + 50);
        const { task, deleteRecords } = buildTask(async () => {
            return progress({ finished: true, deleted: 1 });
        });
        const { controller, calls } = buildController();

        await run(task, { targetType: "cms-entry", targetIds: ids }, controller);

        const batches = deleteRecords.mock.calls.map(([params]) => params.ids);
        expect(batches).toEqual([
            ids.slice(0, TARGETS_PER_CALL),
            ids.slice(TARGETS_PER_CALL, TARGETS_PER_CALL * 2),
            ids.slice(TARGETS_PER_CALL * 2)
        ]);
        expect(calls.done.mock.calls[0]![1]).toEqual({ deleted: 3 });
    });

    it("continues with only the targets left when it runs out of time", async () => {
        const ids = idsFrom(TARGETS_PER_CALL + 2);
        const { task } = buildTask(async () => progress({ finished: true, deleted: 5 }));
        const { controller, calls } = buildController({ timeoutAfter: 1 });

        await run(task, { targetType: "cms-entry", targetIds: ids }, controller);

        expect(calls.done).not.toHaveBeenCalled();
        expect(calls.continue.mock.calls[0]![0]).toEqual({
            targetType: "cms-entry",
            targetIds: ids.slice(TARGETS_PER_CALL),
            deletedSoFar: 5
        });
    });

    it("continues on the same targets when time runs out part-way through them", async () => {
        const { task } = buildTask(async () => progress({ finished: false, deleted: 50 }));
        const { controller, calls } = buildController({ timeoutAfter: 2 });

        await run(task, input, controller);

        expect(calls.continue.mock.calls[0]![0]).toEqual({
            targetType: "cms-entry",
            targetIds: ["abc"],
            deletedSoFar: 100
        });
    });

    it("carries the running total across a continuation", async () => {
        const { task } = buildTask(async () => progress({ finished: true, deleted: 5 }));
        const { controller, calls } = buildController();

        await run(task, { ...input, deletedSoFar: 40 }, controller);

        expect(calls.done.mock.calls[0]![1]).toEqual({ deleted: 45 });
    });

    it("stops on a stall instead of spinning", async () => {
        const { task } = buildTask(async () => progress({ finished: false, deleted: 0 }));
        const { controller, calls } = buildController();

        await run(task, input, controller);

        const error = calls.error.mock.calls[0]![0] as { code: string; message: string };
        expect(error.code).toBe("ActivityLog/Record/PurgeStalledError");
        expect(error.message).toContain('cms-entry "abc"');
        expect(calls.continue).not.toHaveBeenCalled();
    });

    it("reports a repository failure rather than retrying it", async () => {
        const failure = new ActivityRecordPersistenceError(new Error("boom"));
        const { task } = buildTask(async () => Result.fail(failure));
        const { controller, calls } = buildController();

        await run(task, input, controller);

        expect(calls.error.mock.calls[0]![0]).toBe(failure);
        expect(calls.done).not.toHaveBeenCalled();
    });

    it("honours an abort before touching the repository", async () => {
        const { task, deleteRecords } = buildTask(async () => {
            return progress({ finished: true, deleted: 0 });
        });
        const { controller, calls } = buildController({ aborted: true });

        await run(task, input, controller);

        expect(calls.aborted).toHaveBeenCalled();
        expect(deleteRecords).not.toHaveBeenCalled();
    });

    it("declares itself private, self-cleaning and bounded", () => {
        const container = new Container();
        container.register(PurgeActivityRecordsTask);

        // Built without the repository: the runner builds every definition to find one by id.
        const definition = container.resolve(TaskDefinition);

        expect(definition).toMatchObject({
            id: "activityLogPurgeTargetRecords",
            isPrivate: true,
            databaseLogs: false,
            selfCleanup: ["onSuccess", "onAbort"]
        });
        expect(definition.maxIterations).toBeGreaterThan(0);
    });
});
