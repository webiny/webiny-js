import type { Container } from "@webiny/di";
import { TaskDefinition } from "@webiny/api-core/exports/api/tasks.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { NAVIGATION_MENUS_BUILD_TASK } from "~/api/domain/constants.js";
import type {
    BuildGroupTaskInput,
    BuildGroupTaskOutput
} from "~/api/features/BuildGroupTask/types.js";

export interface RunBuildTaskOptions {
    input: BuildGroupTaskInput;
    /** Called on every `isCloseToTimeout()`; defaults to never close. */
    isCloseToTimeout?: () => boolean;
    /** Runs before every iteration after the first, with the iteration index (1, 2, ...). */
    beforeIteration?: (iteration: number) => Promise<void>;
    maxIterations?: number;
}

type BuildTaskResult = TaskDefinition.Result<BuildGroupTaskInput, BuildGroupTaskOutput>;

/**
 * Runs the group build task handler with a hand-made controller. A `continue` input is merged
 * into the previous input, like the background task runner does, until the task stops.
 */
export const runBuildTask = async (
    container: Container,
    options: RunBuildTaskOptions
): Promise<BuildTaskResult[]> => {
    const definition = container
        .resolveAll(TaskDefinition)
        .find(task => task.id === NAVIGATION_MENUS_BUILD_TASK);
    if (!definition) {
        throw new Error(`Task definition "${NAVIGATION_MENUS_BUILD_TASK}" is not registered.`);
    }
    const handler = container.resolveImplementation(
        definition.handler
    ) as unknown as TaskDefinition.Handler<BuildGroupTaskInput, BuildGroupTaskOutput>;

    const controller = {
        state: {
            getTask: () => ({
                id: "task-1",
                createdBy: { id: "id-12345678", displayName: "John Doe", type: "admin" }
            })
        },
        runtime: {
            isCloseToTimeout: () => options.isCloseToTimeout?.() ?? false,
            isAborted: () => false
        },
        response: {
            done: () => ({ status: TaskResultStatus.DONE }),
            continue: (input: BuildGroupTaskInput) => ({
                status: TaskResultStatus.CONTINUE,
                input
            }),
            error: (error: unknown) => ({ status: TaskResultStatus.ERROR, error })
        }
    };

    const responses: BuildTaskResult[] = [];
    let input: BuildGroupTaskInput = options.input;
    const maxIterations = options.maxIterations ?? 10;
    for (let iteration = 0; iteration < maxIterations; iteration++) {
        if (iteration > 0) {
            await options.beforeIteration?.(iteration);
        }
        const response = await handler.run({
            input,
            controller: controller as unknown as TaskDefinition.RunParams<
                BuildGroupTaskInput,
                BuildGroupTaskOutput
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
