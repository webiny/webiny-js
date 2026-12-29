// Gives the task controller its `response` and `runtime`.
import "@webiny/background-tasks/api/features/TaskController/augmentation.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { MOVE_TENANT_TASK } from "./abstractions.js";
import type { MoveTenantTaskInput } from "./abstractions.js";
import { TenantMoveRunner } from "./abstractions.js";

/*
 * A server gives a task a day in one run. Shorter runs let other tasks go in between, and show the
 * server that the task gets further, or it gives up on it after a few restarts.
 */
const MAX_RUN_MS = 5 * 60_000;

class MoveTenantTaskHandlerImpl implements TaskHandler.Interface<MoveTenantTaskInput> {
    public constructor(private readonly runner: TenantMoveRunner.Interface) {}

    public async run({ input, controller }: TaskHandler.RunParams<MoveTenantTaskInput>) {
        const { runtime, response } = controller;
        const endsAt = performance.now() + MAX_RUN_MS;
        const ran = await this.runner.run({
            run: input.run,
            shouldPause: () => runtime.isCloseToTimeout() || performance.now() > endsAt
        });
        if (ran.isFail()) {
            return response.error(ran.error);
        }
        // How far it is, is saved with the move, not in the input.
        const outcome = ran.value;
        if (outcome.status === "ended") {
            return response.done();
        }
        return outcome.status === "waiting"
            ? response.continue(input, { seconds: outcome.seconds })
            : response.continue(input);
    }
}

const MoveTenantTaskHandler = TaskHandler.createImplementation({
    implementation: MoveTenantTaskHandlerImpl,
    dependencies: [TenantMoveRunner]
});

class MoveTenantTaskImpl implements TaskDefinition.Interface<MoveTenantTaskInput> {
    public readonly id = MOVE_TENANT_TASK;
    public readonly title = "Move a tenant to another storage";
    public readonly description =
        "Copies a tenant's data, makes the tenant run on it, and carries over what changed meanwhile.";
    public readonly isPrivate = true;
    public readonly databaseLogs = false;
    // On a server, a run from before the switch can take a day, with a round every 30 seconds until then.
    public readonly maxIterations = 5000;
    // Root has its own record of the move and how it ended.
    public readonly selfCleanup = "always" as const;
    public readonly handler = MoveTenantTaskHandler;
}

export const MoveTenantTask = TaskDefinition.createImplementation({
    implementation: MoveTenantTaskImpl,
    dependencies: []
});
