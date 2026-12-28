import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { StorageCopy } from "~/api/domain/StorageCopy.js";
import { StorageCopyRunner } from "~/api/features/StorageCopy/abstractions.js";
import { CopyTenantTask } from "~/api/features/StorageCopy/CopyTenantTask.js";

describe("Tenant manager: the task that copies a tenant", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    /* Runs the task once, and answers with what it returned after the runner asked to pause. */
    const run = async (elapsedMs: number, isCloseToTimeout = false) => {
        const startedAt = performance.now();
        const now = vi.spyOn(performance, "now").mockReturnValue(startedAt);
        const container = new Container();
        container.registerInstance(StorageCopyRunner, {
            run: async ({ shouldPause }) => {
                now.mockReturnValue(startedAt + elapsedMs);
                return Result.ok(shouldPause() ? "paused" : "finished");
            }
        });
        container.register(CopyTenantTask);
        const definition = container.resolve(TaskDefinition);
        const handler = container.resolveImplementation(definition.handler);
        const copy = StorageCopy.start({ tenantId: "acme", source: "default", target: "pg" });
        const input = { copy: copy.toRecord() };
        const controller = {
            runtime: { isCloseToTimeout: () => isCloseToTimeout },
            response: { done: () => "done", continue: (next: unknown) => next }
        };
        const params = { input, controller, definition } as unknown as TaskHandler.RunParams;
        return { result: await handler.run(params), input };
    };

    it("continues in another run when time is almost up, or after 5 minutes", async () => {
        expect((await run(4 * 60_000)).result).toBe("done");

        const outOfTime = await run(0, true);
        expect(outOfTime.result).toBe(outOfTime.input);
        const long = await run(6 * 60_000);
        expect(long.result).toBe(long.input);
    });
});
