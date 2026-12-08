import { TaskDataStatus } from "@webiny/background-tasks/api";
import { AbortTaskUseCase } from "@webiny/background-tasks/api";
import { ListTasksUseCase } from "@webiny/background-tasks/api";
import type { IMockDataManagerInput } from "~/tasks/MockDataManager/types.js";
import type { IMockDataManagerOutput } from "~/tasks/MockDataManager/types.js";
import { calculateAmounts } from "./calculateAmounts.js";
import type { IMockDataCreatorInput } from "~/tasks/MockDataCreator/types.js";
import { calculateSeconds } from "./calculateSeconds.js";
import { WAIT_MAX_SECONDS } from "./calculateSeconds.js";
import { createModelAndGroup } from "~/tasks/MockDataManager/createModelAndGroup.js";
import type { StorageCmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { Context } from "~/types.js";
import { disableIndexing } from "~/utils/index.js";
import { enableIndexing } from "~/utils/index.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { MOCK_DATA_CREATOR_TASK_ID } from "~/tasks/MockDataCreatorTask.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { OpenSearchClient } from "@webiny/api-opensearch/exports/api/opensearch.js";
import type { CmsModelOpenSearchIndexProvider } from "@webiny/api-headless-cms-utils-os/exports/api/cms/opensearch.js";

export class MockDataManager<I extends IMockDataManagerInput, O extends IMockDataManagerOutput> {
    constructor(
        private readonly context: Context,
        private readonly openSearchClient: OpenSearchClient.Interface,
        private readonly indexProvider: CmsModelOpenSearchIndexProvider.Interface
    ) {}

    public async execute(
        params: TaskDefinition.RunParams<I, O>
    ): Promise<TaskDefinition.Result<I, O>> {
        const { input, controller } = params;

        const taskId = controller.state.getTask().id;
        if (controller.runtime.isAborted()) {
            await this.abortChildTasks(this.context, taskId);
            return controller.response.aborted();
        } else if (input.seconds) {
            const items = await this.listChildTasksNotDone(this.context, taskId);

            /**
             * If there are still running creator tasks, we need to wait a bit more.
             */
            if (items.length > 0) {
                return controller.response.continue(
                    {
                        ...input
                    },
                    {
                        seconds: input.seconds || WAIT_MAX_SECONDS
                    }
                );
            }
            /**
             * If there are no running tasks, we can enable indexing and finish the manager task.
             */
            await enableIndexing({
                client: this.openSearchClient.use(),
                model: {
                    modelId: input.modelId,
                    tenant: "root"
                } as StorageCmsModel,
                indexProvider: this.indexProvider
            });
            return controller.response.done();
        }

        const result = await createModelAndGroup({
            context: this.context,
            modelId: input.modelId,
            overwrite: input.overwrite
        });
        if (typeof result === "string") {
            return controller.response.done(result);
        }

        await disableIndexing({
            model: result.model,
            client: this.openSearchClient.use(),
            indexProvider: this.indexProvider
        });

        const { amountOfTasks, amountOfRecords } = calculateAmounts(input.amount);

        const seconds = calculateSeconds(amountOfRecords);

        for (let current = 0; current < amountOfTasks; current++) {
            const triggered = await controller.task.trigger<IMockDataCreatorInput>({
                definition: MOCK_DATA_CREATOR_TASK_ID,
                input: {
                    totalAmount: amountOfRecords,
                    createdAmount: 0
                },
                name: `Mock Data Creator Task #${current + 1} of ${amountOfTasks}`
            });
            if (triggered.isFail()) {
                return controller.response.error(triggered.error);
            }
        }

        return controller.response.continue(
            {
                ...input,
                seconds,
                amountOfTasks,
                amountOfRecords
            },
            {
                seconds
            }
        );
    }

    private async listChildTasksNotDone(context: Context, id: string): Promise<TaskService.Task[]> {
        const result = await context.container.resolve(ListTasksUseCase).execute({
            where: {
                parentId: id,
                taskStatus_in: [TaskDataStatus.PENDING, TaskDataStatus.RUNNING]
            },
            limit: 10000
        });
        if (result.isFail()) {
            throw result.error;
        }
        return result.value.items;
    }

    private async abortChildTasks(context: Context, id: string): Promise<void> {
        const items = await this.listChildTasksNotDone(context, id);
        for (const item of items) {
            await context.container.resolve(AbortTaskUseCase).execute({
                id: item.id,
                message: "Aborted by parent task."
            });
        }
    }
}
