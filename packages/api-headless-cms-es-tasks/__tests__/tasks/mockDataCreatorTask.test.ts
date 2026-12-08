import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { useHandler } from "~tests/context/useHandler";
import { createRunner } from "@webiny/background-tasks/testing/index.js";
import type { IMockDataCreatorInput } from "~/tasks/MockDataCreator/types";
import type { IMockDataCreatorOutput } from "~/tasks/MockDataCreator/types";
import type { ICreateModelAndGroupResultSuccess } from "~/tasks/MockDataManager/createModelAndGroup";
import { createModelAndGroup } from "~/tasks/MockDataManager/createModelAndGroup";
import { CARS_MODEL_ID } from "~/tasks/MockDataManager/constants";
import { disableIndexing } from "~/utils";
import { enableIndexing } from "~/utils";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { MOCK_DATA_CREATOR_TASK_ID } from "~/tasks/MockDataCreatorTask.js";
import type { Context } from "~/types.js";
import { MOCK_DATA_MANAGER_TASK_ID } from "~/tasks/MockDataManagerTask.js";
import { OpenSearchClient } from "@webiny/api-opensearch/exports/api/opensearch.js";
import { CmsModelOpenSearchIndexProvider } from "@webiny/api-headless-cms-utils-os/exports/api/cms/opensearch.js";
import { CreateTaskUseCase } from "@webiny/background-tasks/api";

vi.setConfig({
    testTimeout: 120_000
});

function getDataCreatorTaskDefinition(
    context: Context
): TaskDefinition.Interface<IMockDataCreatorInput, IMockDataCreatorOutput> {
    const definitions = context.container.resolveAll(TaskDefinition);
    const definition = definitions.find(def => def.id === MOCK_DATA_CREATOR_TASK_ID);

    if (definition) {
        return definition as TaskDefinition.Interface<
            IMockDataCreatorInput,
            IMockDataCreatorOutput
        >;
    }

    throw Error(`Task definition ${MOCK_DATA_MANAGER_TASK_ID} not found!`);
}

describe("mock data creator task", () => {
    it("should create a mock data creator task", async () => {
        const { handler } = useHandler();

        const context = await handler();
        const opensearch = context.container.resolve(OpenSearchClient);
        const indexProvider = context.container.resolve(CmsModelOpenSearchIndexProvider);

        const definition = getDataCreatorTaskDefinition(context);

        const modelAndGroupResult = (await createModelAndGroup({
            context,
            modelId: CARS_MODEL_ID
        })) as ICreateModelAndGroupResultSuccess;
        expect(modelAndGroupResult).not.toBeInstanceOf(String);

        await disableIndexing({
            client: opensearch.use(),
            model: modelAndGroupResult.model,
            indexProvider
        });

        const task = (
            await context.container.resolve(CreateTaskUseCase).execute<IMockDataCreatorInput>({
                definitionId: definition.id,
                name: "Testing of a Mock Data Creator Task",
                input: {
                    createdAmount: 0,
                    totalAmount: 100
                }
            })
        ).value;

        const runner = createRunner<IMockDataCreatorInput, IMockDataCreatorOutput>({
            context,
            task: definition
        });

        const result = await runner({
            webinyTaskId: task.id,
            tenant: "root"
        });

        await enableIndexing({
            client: opensearch.use(),
            model: modelAndGroupResult.model,
            indexProvider
        });

        expect(result).toMatchObject({
            status: TaskResultStatus.DONE
        });
    });
});
