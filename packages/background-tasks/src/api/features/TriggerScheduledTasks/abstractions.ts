import { createAbstraction } from "@webiny/feature/api";
import type { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { TriggerTaskUseCase } from "~/api/features/TriggerTask/abstractions.js";

export interface ITriggerScheduledTasksFailure {
    definition: string;
    error: TriggerTaskUseCase.Error;
}

export interface ITriggerScheduledTasksResult {
    triggered: string[];
    // One definition that fails to start does not stop the others.
    failed: ITriggerScheduledTasksFailure[];
}

export interface ITriggerScheduledTasksUseCase {
    execute(schedule: TaskDefinition.Schedule): Promise<ITriggerScheduledTasksResult>;
}

export const TriggerScheduledTasksUseCase = createAbstraction<ITriggerScheduledTasksUseCase>(
    "Tasks/TriggerScheduledTasksUseCase"
);

export namespace TriggerScheduledTasksUseCase {
    export type Interface = ITriggerScheduledTasksUseCase;
    export type Result = ITriggerScheduledTasksResult;
    export type Failure = ITriggerScheduledTasksFailure;
}

export interface IRootScheduledTasksTrigger {
    execute(schedule: TaskDefinition.Schedule): Promise<ITriggerScheduledTasksResult>;
}

/*
 * The entry point a host calls from its root container: the EventBridge rule on AWS, the timer on
 * the standalone server. Scheduled tasks are started as the root tenant.
 */
export const RootScheduledTasksTrigger = createAbstraction<IRootScheduledTasksTrigger>(
    "Tasks/RootScheduledTasksTrigger"
);

export namespace RootScheduledTasksTrigger {
    export type Interface = IRootScheduledTasksTrigger;
}
