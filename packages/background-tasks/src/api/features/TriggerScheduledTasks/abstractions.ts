import { createAbstraction } from "@webiny/feature/api";
import type { BaseError } from "@webiny/feature/api";
import type { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";

export interface ITriggerScheduledTasksFailure {
    definition: string;
    error: BaseError;
}

export interface ITriggerScheduledTasksResult {
    // Ids of the definitions whose task was started.
    triggered: string[];
    // Definitions whose task could not be started. The others were still started.
    failed: ITriggerScheduledTasksFailure[];
}

export interface ITriggerScheduledTasksUseCase {
    execute(schedule: TaskDefinition.Schedule): Promise<ITriggerScheduledTasksResult>;
}

/**
 * Starts the task of every definition with the given `schedule`, with no input. The host calls it
 * in the root tenant's scope: an EventBridge rule on AWS, a timer on the standalone server.
 */
export const TriggerScheduledTasksUseCase = createAbstraction<ITriggerScheduledTasksUseCase>(
    "Tasks/TriggerScheduledTasksUseCase"
);

export namespace TriggerScheduledTasksUseCase {
    export type Interface = ITriggerScheduledTasksUseCase;
    export type Result = ITriggerScheduledTasksResult;
    export type Failure = ITriggerScheduledTasksFailure;
}
