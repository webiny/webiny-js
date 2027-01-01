import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TenantMoveFailedError } from "~/api/domain/errors.js";
import { TenantMoveRunner } from "~/api/features/TenantMove/abstractions.js";
import { MoveTenantTask } from "~/api/features/TenantMove/MoveTenantTask.js";
import { createMove } from "./createMove.js";

const input = { run: createMove().run };

describe("Tenant manager: the task that moves a tenant", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    /* Runs the task once, and answers with what it returned. */
    const runWith = async (runner: TenantMoveRunner.Interface["run"], isCloseToTimeout = false) => {
        const container = new Container();
        container.registerInstance(TenantMoveRunner, { run: runner });
        container.register(MoveTenantTask);
        const definition = container.resolve(TaskDefinition);
        const handler = container.resolveImplementation(definition.handler);
        const controller = {
            runtime: { isCloseToTimeout: () => isCloseToTimeout },
            response: {
                done: () => "done",
                error: (error: Error) => error.message,
                continue: (next: unknown, options?: unknown) => ["continue", next, options]
            }
        };
        const params = { input, controller, definition } as unknown as TaskHandler.RunParams;
        return handler.run(params);
    };

    it("continues in another run when time is almost up, or after 5 minutes", async () => {
        const startedAt = performance.now();
        const now = vi.spyOn(performance, "now").mockReturnValue(startedAt);
        const run = (elapsedMs: number, isCloseToTimeout = false) => {
            now.mockReturnValue(startedAt);
            return runWith(async ({ shouldPause }) => {
                now.mockReturnValue(startedAt + elapsedMs);
                return Result.ok({ status: shouldPause() ? "paused" : "ended" });
            }, isCloseToTimeout);
        };

        expect(await run(4 * 60_000)).toBe("done");
        expect(await run(0, true)).toEqual(["continue", input, undefined]);
        expect(await run(6 * 60_000)).toEqual(["continue", input, undefined]);
    });

    it("waits between runs for as long as the move has to", async () => {
        const waiting = await runWith(async () => Result.ok({ status: "waiting", seconds: 30 }));

        expect(waiting).toEqual(["continue", input, { seconds: 30 }]);
    });

    it("fails with what the move failed with", async () => {
        const error = new TenantMoveFailedError(new Error("It differs."));

        expect(await runWith(async () => Result.fail(error))).toBe("It differs.");
    });
});
