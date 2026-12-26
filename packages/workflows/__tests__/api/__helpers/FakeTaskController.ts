import "@webiny/background-tasks/api/features/TaskController/augmentation.js";
import { type IResponseError } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { type ITaskInput } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { type ITaskOutput } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { TaskController } from "@webiny/api-core/features/task/TaskController/index.js";
import { TaskDataStatus } from "@webiny/api-core/features/task/TaskService/index.js";
import { type TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import type { StepRunTaskInput } from "~/api/features/stepRun/types.js";
import { NOW } from "./fixtures.js";
import { requester } from "./fixtures.js";

const toStoredError = (error: IResponseError | Error): IResponseError => {
    const stored: Record<string, unknown> = {};
    for (const key of Object.getOwnPropertyNames(error)) {
        if (key !== "stack") {
            stored[key] = (error as unknown as Record<string, unknown>)[key];
        }
    }
    return stored as unknown as IResponseError;
};

export interface FakeTaskControllerParams<I extends ITaskInput = StepRunTaskInput> {
    taskId?: string;
    createdById?: string;
    iterations?: number;
    input?: I;
    definitionId?: string;
    output?: ITaskOutput;
    outputUpdateError?: Error;
    remainingMilliseconds?: number;
    isCloseToTimeout?: (seconds?: number) => boolean;
}

export const createFakeTaskController = <I extends ITaskInput = StepRunTaskInput>(
    params: FakeTaskControllerParams<I> = {}
) => {
    const task: TaskService.Task<I> = {
        id: params.taskId ?? "task-1",
        name: "Workflow step: Check links",
        definitionId: params.definitionId ?? "workflowsStepRun",
        executionName: "",
        input: params.input ?? ({ reviewId: "review-1", stepId: "automation" } as unknown as I),
        iterations: params.iterations ?? 1,
        taskStatus: TaskDataStatus.RUNNING,
        eventResponse: undefined,
        createdOn: NOW,
        savedOn: NOW,
        createdBy: {
            id: params.createdById ?? requester.id,
            displayName: requester.displayName,
            type: "admin"
        }
    };
    let output: ITaskOutput | undefined = params.output;
    const outputUpdates: ITaskOutput[] = [];

    const controller = {
        response: {
            done: (message?: string, doneOutput?: ITaskOutput) => ({
                status: TaskResultStatus.DONE,
                message,
                output: doneOutput
            }),
            continue: (input: I, options?: { seconds: number }) => ({
                status: TaskResultStatus.CONTINUE,
                input,
                wait: options && options.seconds >= 1 ? options.seconds : undefined
            }),
            error: (error: IResponseError | Error | string) => ({
                status: TaskResultStatus.ERROR,
                error: typeof error === "string" ? { message: error } : toStoredError(error)
            }),
            aborted: () => ({ status: TaskResultStatus.ABORTED })
        },
        state: {
            getTask: () => task,
            getStatus: () => task.taskStatus,
            getInput: () => task.input,
            getOutput: () => output,
            updateInput: async () => undefined,
            updateOutput: async (values: ITaskOutput) => {
                if (params.outputUpdateError) {
                    throw params.outputUpdateError;
                }
                outputUpdates.push(structuredClone(values));
                output = { ...output, ...values };
            }
        },
        logger: {
            info: async () => undefined,
            error: async () => undefined
        },
        task: {
            trigger: async () => {
                throw new Error("The step run handler never triggers child tasks.");
            },
            listChildren: async () => []
        },
        runtime: {
            isCloseToTimeout: (seconds?: number) => params.isCloseToTimeout?.(seconds) ?? false,
            isAborted: () => false,
            getRemainingSeconds: () => Math.floor((params.remainingMilliseconds ?? 900000) / 1000),
            getRemainingMilliseconds: () => params.remainingMilliseconds ?? 900000
        }
    };

    return {
        controller: controller as unknown as TaskController.Interface<I>,
        task,
        outputUpdates
    };
};
