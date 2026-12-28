// Gives the task controller its `response` and `runtime`.
import "@webiny/background-tasks/api/features/TaskController/augmentation.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { StorageCopy } from "~/api/domain/StorageCopy.js";
import { COPY_TENANT_TASK } from "./abstractions.js";
import type { CopyTenantTaskInput } from "./abstractions.js";
import { StorageCopyRunner } from "./abstractions.js";

/*
 * A server gives a task a day in one run. Shorter runs let other tasks go in between, and show the
 * server that the task gets further, or it gives up on it after a few restarts.
 */
const MAX_RUN_MS = 5 * 60_000;

class CopyTenantTaskHandlerImpl implements TaskHandler.Interface<CopyTenantTaskInput> {
    public constructor(private readonly runner: StorageCopyRunner.Interface) {}

    public async run({ input, controller }: TaskHandler.RunParams<CopyTenantTaskInput>) {
        const { runtime, response } = controller;
        const endsAt = performance.now() + MAX_RUN_MS;
        const copied = await this.runner.run({
            copy: StorageCopy.fromRecord(input.copy),
            shouldPause: () => runtime.isCloseToTimeout() || performance.now() > endsAt
        });
        if (copied.isFail()) {
            return response.error(copied.error);
        }
        // The place is saved with the copy, not in the input.
        return copied.value === "paused" ? response.continue(input) : response.done();
    }
}

const CopyTenantTaskHandler = TaskHandler.createImplementation({
    implementation: CopyTenantTaskHandlerImpl,
    dependencies: [StorageCopyRunner]
});

class CopyTenantTaskImpl implements TaskDefinition.Interface<CopyTenantTaskInput> {
    public readonly id = COPY_TENANT_TASK;
    public readonly title = "Copy a tenant to another storage";
    public readonly description = "Copies a tenant's data, so the tenant can be moved there.";
    public readonly isPrivate = true;
    public readonly databaseLogs = false;
    // At 5 minutes each, days of copying.
    public readonly maxIterations = 1000;
    // Root has its own record of the copy and how it ended.
    public readonly selfCleanup = "always" as const;
    public readonly handler = CopyTenantTaskHandler;
}

export const CopyTenantTask = TaskDefinition.createImplementation({
    implementation: CopyTenantTaskImpl,
    dependencies: []
});
