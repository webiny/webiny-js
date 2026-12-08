import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { GetModelUseCase } from "@webiny/api-headless-cms/features/contentModel/GetModel/index.js";
import { DeleteTaskLogUseCase } from "@webiny/background-tasks/api";
import { DeleteTaskUseCase } from "@webiny/background-tasks/api";
import { ListTaskLogsUseCase } from "@webiny/background-tasks/api";
import { ListTasksUseCase } from "@webiny/background-tasks/api";
import { TriggerTaskUseCase } from "@webiny/background-tasks/api";
import type { IBulkActionOperationByModelInput } from "~/types.js";
import type { IBulkActionOperationByModelOutput } from "~/types.js";
import type { IBulkActionOperationInput } from "~/types.js";
import type { IBulkActionOperationOutput } from "~/types.js";
import { BulkActionOperationByModelAction } from "~/types.js";
import { EntriesBulkAction } from "./abstractions.js";
import { EntriesBulkActionConfig } from "./abstractions.js";
import { BulkActionName } from "~/domain/BulkActionName.js";
import { ChildTasksCleanup } from "./internals/ChildTasksCleanup.js";
import { ProcessTask } from "./internals/ProcessTask.js";
import { CreateTasksByModel } from "./internals/CreateTasksByModel.js";
import { ProcessTasksByModel } from "./internals/ProcessTasksByModel.js";
import type { Container } from "@webiny/di";
import { RequestContainer } from "@webiny/api-kernel-core";
import { Logger } from "@webiny/api-core/features/logger/index.js";

export const BULK_ACTION_LIST_TASK_ID = "hcmsBulkListEntries";
export const BULK_ACTION_PROCESS_TASK_ID = "hcmsBulkProcessEntries";

const resolveBulkAction = (container: Container, actionName: string) => {
    const bulkActions = container.resolveAll(EntriesBulkAction);
    const action = bulkActions.find(a => BulkActionName.from(a.name) === actionName);
    if (!action) {
        throw new Error(`Unknown bulk action: "${actionName}"`);
    }
    return action;
};

class BulkActionListTaskHandlerImpl implements TaskHandler.Interface<
    IBulkActionOperationByModelInput,
    IBulkActionOperationByModelOutput
> {
    constructor(
        private readonly container: Container,
        private readonly getModel: GetModelUseCase.Interface,
        private readonly listTasks: ListTasksUseCase.Interface,
        private readonly triggerTask: TriggerTaskUseCase.Interface,
        private readonly listTaskLogs: ListTaskLogsUseCase.Interface,
        private readonly deleteTaskLog: DeleteTaskLogUseCase.Interface,
        private readonly deleteTask: DeleteTaskUseCase.Interface,
        private readonly bulkActionsConfig: EntriesBulkActionConfig.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async run({
        input,
        controller,
        definition
    }: TaskHandler.RunParams<IBulkActionOperationByModelInput, IBulkActionOperationByModelOutput>) {
        try {
            if (!input.modelId) {
                return controller.response.error(`Missing "modelId" in the input.`);
            }
            if (!input.actionName) {
                return controller.response.error(`Missing "actionName" in the input.`);
            }

            const bulkAction = resolveBulkAction(this.container, input.actionName);
            const batchSize = bulkAction.batchSize ?? this.bulkActionsConfig.batchSize ?? 100;
            const action = input.action ?? BulkActionOperationByModelAction.CREATE_SUBTASKS;

            switch (action) {
                case BulkActionOperationByModelAction.PROCESS_SUBTASKS: {
                    const processTasks = new ProcessTasksByModel(
                        this.listTasks,
                        BULK_ACTION_PROCESS_TASK_ID
                    );
                    return await processTasks.execute({ input, controller, definition });
                }
                case BulkActionOperationByModelAction.CREATE_SUBTASKS:
                case BulkActionOperationByModelAction.CHECK_MORE_SUBTASKS: {
                    const createTasks = new CreateTasksByModel(
                        this.getModel,
                        this.triggerTask,
                        bulkAction,
                        BULK_ACTION_PROCESS_TASK_ID,
                        batchSize,
                        this.logger
                    );
                    return await createTasks.execute({ input, controller, definition });
                }
                case BulkActionOperationByModelAction.END_TASK: {
                    return controller.response.done(
                        `Task done: bulk action "${input.actionName}" has been successfully processed for entries from "${input.modelId}" model.`
                    );
                }
                default:
                    return controller.response.error(`Unknown action: ${action}`);
            }
        } catch (ex) {
            return controller.response.error(
                ex.message ?? "Error while executing bulk action list task"
            );
        }
    }

    async onDone({ task }: TaskHandler.LifecycleHookParams): Promise<void> {
        await this.cleanup(task);
    }

    async onError({ task }: TaskHandler.LifecycleHookParams) {
        await this.cleanup(task);
    }

    async onAbort({ task }: TaskHandler.LifecycleHookParams) {
        await this.cleanup(task);
    }

    async onMaxIterations({ task }: TaskHandler.LifecycleHookParams) {
        await this.cleanup(task);
    }

    async cleanup(task: TaskDefinition.Task) {
        const childTasksCleanup = new ChildTasksCleanup();
        try {
            await childTasksCleanup.execute({
                listTasks: this.listTasks,
                listTaskLogs: this.listTaskLogs,
                deleteTaskLog: this.deleteTaskLog,
                deleteTask: this.deleteTask,
                task
            });
        } catch (ex) {
            this.logger.error({ error: ex }, "Error while cleaning bulk action list child tasks.");
        }
    }
}

const BulkActionListTaskHandler = TaskHandler.createImplementation({
    implementation: BulkActionListTaskHandlerImpl,
    dependencies: [
        RequestContainer,
        GetModelUseCase,
        ListTasksUseCase,
        TriggerTaskUseCase,
        ListTaskLogsUseCase,
        DeleteTaskLogUseCase,
        DeleteTaskUseCase,
        EntriesBulkActionConfig,
        Logger
    ]
});

class BulkActionListTask implements TaskDefinition.Interface {
    public readonly id = BULK_ACTION_LIST_TASK_ID;
    public readonly title = "Headless CMS: list entries for bulk action";
    public readonly maxIterations = 500;
    public readonly databaseLogs = false;
    public readonly isPrivate = true;
    public readonly selfCleanup = ["onSuccess" as const, "onAbort" as const];

    handler = BulkActionListTaskHandler;
}

class BulkActionProcessTaskHandlerImpl implements TaskHandler.Interface<
    IBulkActionOperationInput,
    IBulkActionOperationOutput
> {
    constructor(
        private readonly container: Container,
        private readonly getModel: GetModelUseCase.Interface,
        private readonly logger: Logger.Interface
    ) {}

    async run({
        input,
        controller,
        definition
    }: TaskHandler.RunParams<IBulkActionOperationInput, IBulkActionOperationOutput>) {
        try {
            if (!input.actionName) {
                return controller.response.error(`Missing "actionName" in the input.`);
            }

            const bulkAction = resolveBulkAction(this.container, input.actionName);
            const processTask = new ProcessTask(bulkAction, this.getModel, this.logger);
            return await processTask.execute({ input, controller, definition });
        } catch (ex) {
            return controller.response.error(
                ex.message ?? "Error while executing bulk action process task"
            );
        }
    }
}

const BulkActionProcessTaskHandler = TaskHandler.createImplementation({
    implementation: BulkActionProcessTaskHandlerImpl,
    dependencies: [RequestContainer, GetModelUseCase, Logger]
});

class BulkActionProcessTask implements TaskDefinition.Interface {
    public readonly id = BULK_ACTION_PROCESS_TASK_ID;
    public readonly title = "Headless CMS: process entries for bulk action";
    public readonly maxIterations = 2;
    public readonly databaseLogs = false;
    public readonly isPrivate = true;
    public readonly selfCleanup = ["onSuccess" as const, "onAbort" as const];

    handler = BulkActionProcessTaskHandler;
}

export const BulkActionListTaskDefinition = TaskDefinition.createImplementation({
    implementation: BulkActionListTask,
    dependencies: []
});

export const BulkActionProcessTaskDefinition = TaskDefinition.createImplementation({
    implementation: BulkActionProcessTask,
    dependencies: []
});
