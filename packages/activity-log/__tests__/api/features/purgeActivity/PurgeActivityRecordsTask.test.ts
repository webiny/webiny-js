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
import type { ActivityTarget } from "~/api/domain/types.js";
import { ActivityRecordsRepository } from "~/api/features/activityRecords/index.js";
import { PurgeActivityRecordsTask } from "~/api/features/purgeActivity/PurgeActivityRecordsTask.js";
import type { IPurgeActivityRecordsInput } from "~/api/features/purgeActivity/PurgeActivityRecordsTask.js";

/*
 * The purge removes a bounded chunk per pass and must never spin: every pass finishes a target,
 * removes something, or stops.
 */

type Progress = { finished: boolean; deleted: number };
type DeleteAll = (target: ActivityTarget) => Promise<unknown>;

const progress = (value: Progress) => Result.ok(value);

const buildTask = (deleteAllForTarget: DeleteAll) => {
    const container = new Container();
    const deleteSpy = vi.fn(deleteAllForTarget);

    container.registerInstance(ActivityRecordsRepository, {
        deleteAllForTarget: deleteSpy
    } as never);
    container.register(PurgeActivityRecordsTask);

    // The runner builds a task the same way: the definition first, then only its handler.
    const definition = container.resolve(TaskDefinition);
    const handlerClass = definition.handler as Constructor<TaskHandler.Interface>;

    return { task: container.resolveImplementation(handlerClass), deleteAllForTarget: deleteSpy };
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
    it("finishes when the repository reports the target clear", async () => {
        const { task } = buildTask(async () => progress({ finished: true, deleted: 7 }));
        const { controller, calls } = buildController();

        await run(task, input, controller);

        expect(calls.done.mock.calls[0]![1]).toEqual({ deleted: 7 });
    });

    it("keeps going across chunks until the target is clear", async () => {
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

    it("clears every target of a bulk delete, one after another", async () => {
        const { task, deleteAllForTarget } = buildTask(async () => {
            return progress({ finished: true, deleted: 2 });
        });
        const { controller, calls } = buildController();

        await run(task, { targetType: "cms-entry", targetIds: ["a", "b", "c"] }, controller);

        const cleared = deleteAllForTarget.mock.calls.map(([target]) => target.id);
        expect(cleared).toEqual(["a", "b", "c"]);
        expect(calls.done.mock.calls[0]![1]).toEqual({ deleted: 6 });
    });

    it("continues with only the targets left when it runs out of time", async () => {
        const { task } = buildTask(async () => progress({ finished: true, deleted: 5 }));
        const { controller, calls } = buildController({ timeoutAfter: 1 });

        await run(task, { targetType: "cms-entry", targetIds: ["a", "b", "c"] }, controller);

        expect(calls.done).not.toHaveBeenCalled();
        expect(calls.continue.mock.calls[0]![0]).toEqual({
            targetType: "cms-entry",
            targetIds: ["b", "c"],
            deletedSoFar: 5
        });
    });

    it("continues on the same target when time runs out part-way through it", async () => {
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
        const { task, deleteAllForTarget } = buildTask(async () => {
            return progress({ finished: true, deleted: 0 });
        });
        const { controller, calls } = buildController({ aborted: true });

        await run(task, input, controller);

        expect(calls.aborted).toHaveBeenCalled();
        expect(deleteAllForTarget).not.toHaveBeenCalled();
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
