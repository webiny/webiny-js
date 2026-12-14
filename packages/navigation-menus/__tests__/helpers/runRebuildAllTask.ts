import type { Container } from "@webiny/di";
import { TaskDefinition } from "@webiny/api-core/exports/api/tasks.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { NAVIGATION_MENUS_REBUILD_ALL_TASK } from "~/api/domain/constants.js";
import type { RebuildAllTaskInput } from "~/api/features/RebuildAllTask/types.js";
import type { RebuildAllTaskOutput } from "~/api/features/RebuildAllTask/types.js";

export interface RunRebuildAllTaskOptions {
    input: RebuildAllTaskInput;
    /** Called on every `isCloseToTimeout()`; defaults to never close. */
    isCloseToTimeout?: () => boolean;
    /** Runs before every iteration after the first, with the iteration index (1, 2, ...). */
    beforeIteration?: (iteration: number) => Promise<void>;
    maxIterations?: number;
}

type RebuildAllTaskResult = TaskDefinition.Result<RebuildAllTaskInput, RebuildAllTaskOutput>;

/**
 * Runs the rebuild-all task handler with a hand-made controller. A `continue` input is merged
 * into the previous input, like the background task runner does, until the task stops.
 */
export const runRebuildAllTask = async (
    container: Container,
    options: RunRebuildAllTaskOptions
): Promise<RebuildAllTaskResult[]> => {
    const definition = container
        .resolveAll(TaskDefinition)
        .find(task => task.id === NAVIGATION_MENUS_REBUILD_ALL_TASK);
    if (!definition) {
        throw new Error(
            `Task definition "${NAVIGATION_MENUS_REBUILD_ALL_TASK}" is not registered.`
        );
    }
    const handler = container.resolveImplementation(
        definition.handler
    ) as unknown as TaskDefinition.Handler<RebuildAllTaskInput, RebuildAllTaskOutput>;

    const controller = {
        state: {
            getTask: () => ({ id: "task-1" })
        },
        runtime: {
            isCloseToTimeout: () => options.isCloseToTimeout?.() ?? false,
            isAborted: () => false
        },
        response: {
            done: () => ({ status: TaskResultStatus.DONE }),
            continue: (input: RebuildAllTaskInput) => ({
                status: TaskResultStatus.CONTINUE,
                input
            }),
            error: (error: unknown) => ({ status: TaskResultStatus.ERROR, error })
        }
    };

    const responses: RebuildAllTaskResult[] = [];
    let input: RebuildAllTaskInput = options.input;
    const maxIterations = options.maxIterations ?? 10;
    for (let iteration = 0; iteration < maxIterations; iteration++) {
        if (iteration > 0) {
            await options.beforeIteration?.(iteration);
        }
        const response = await handler.run({
            input,
            controller: controller as unknown as TaskDefinition.RunParams<
                RebuildAllTaskInput,
                RebuildAllTaskOutput
            >["controller"],
            definition
        });
        responses.push(response);
        if (response.status !== TaskResultStatus.CONTINUE) {
            return responses;
        }
        input = { ...input, ...response.input };
    }
    throw new Error(`The task did not finish in ${maxIterations} iterations.`);
};
