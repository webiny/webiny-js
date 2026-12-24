import type { Container } from "@webiny/di";
import { TaskDefinition } from "@webiny/api-core/exports/api/tasks.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { NAVIGATION_MENUS_DUPLICATE_GROUP_TASK } from "~/api/domain/constants.js";
import type { DuplicateGroupTaskInput } from "~/api/features/DuplicateGroupTask/types.js";
import type { DuplicateGroupTaskOutput } from "~/api/features/DuplicateGroupTask/types.js";

export interface RunDuplicateGroupTaskOptions {
    input: DuplicateGroupTaskInput;
    isCloseToTimeout?: () => boolean;
    beforeIteration?: (iteration: number) => Promise<void>;
    maxIterations?: number;
}

type DuplicateGroupTaskResult = TaskDefinition.Result<
    DuplicateGroupTaskInput,
    DuplicateGroupTaskOutput
>;

// A `continue` input is merged into the previous input, like the background task runner does.
export const runDuplicateGroupTask = async (
    container: Container,
    options: RunDuplicateGroupTaskOptions
): Promise<DuplicateGroupTaskResult[]> => {
    const definition = container
        .resolveAll(TaskDefinition)
        .find(task => task.id === NAVIGATION_MENUS_DUPLICATE_GROUP_TASK);
    if (!definition) {
        throw new Error(
            `Task definition "${NAVIGATION_MENUS_DUPLICATE_GROUP_TASK}" is not registered.`
        );
    }
    const handler = container.resolveImplementation(
        definition.handler
    ) as unknown as TaskDefinition.Handler<DuplicateGroupTaskInput, DuplicateGroupTaskOutput>;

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
            continue: (input: DuplicateGroupTaskInput) => ({
                status: TaskResultStatus.CONTINUE,
                input
            }),
            error: (error: unknown) => ({ status: TaskResultStatus.ERROR, error })
        }
    };

    const responses: DuplicateGroupTaskResult[] = [];
    let input: DuplicateGroupTaskInput = options.input;
    const maxIterations = options.maxIterations ?? 10;
    for (let iteration = 0; iteration < maxIterations; iteration++) {
        if (iteration > 0) {
            await options.beforeIteration?.(iteration);
        }
        const response = await handler.run({
            input,
            controller: controller as unknown as TaskDefinition.RunParams<
                DuplicateGroupTaskInput,
                DuplicateGroupTaskOutput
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
