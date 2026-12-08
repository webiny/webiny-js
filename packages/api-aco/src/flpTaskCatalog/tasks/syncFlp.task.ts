import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { SYNC_FLP_TASK_ID } from "~/flp/tasks/index.js";
import { UPDATE_FLP_TASK_ID } from "~/flp/tasks/index.js";
import { type ISyncFlpTaskInput } from "~/types.js";
import { type IUpdateFlpTaskInput } from "~/types.js";
import { FM_FILE_TYPE } from "~/constants.js";
import { GetFolderUseCase } from "~/features/folder/GetFolder/abstractions.js";
import { ListFoldersUseCase } from "~/features/folder/ListFolders/abstractions.js";

class SyncFlpTaskHandlerImpl implements TaskHandler.Interface<ISyncFlpTaskInput> {
    public constructor(
        private getFolder: GetFolderUseCase.Interface,
        private listFolders: ListFoldersUseCase.Interface,
        private listModels: ListModelsUseCase.Interface
    ) {}

    async run({ input, controller }: TaskHandler.RunParams<ISyncFlpTaskInput>) {
        try {
            if (controller.runtime.isAborted()) {
                return controller.response.aborted();
            }

            /**
             * `folderId` provided in the task input. We need to:
             *
             * - update the FLP records for the found folder and all its descendants.
             */
            if (input.folderId) {
                const result = await this.getFolder.execute(input.folderId);
                if (result.isFail()) {
                    return controller.response.error(result.error);
                }
                const folder = result.value;

                const triggered = await controller.task.trigger<IUpdateFlpTaskInput>({
                    definition: UPDATE_FLP_TASK_ID,
                    input: {
                        folder
                    }
                });
                if (triggered.isFail()) {
                    return controller.response.error(triggered.error);
                }

                return controller.response.done(
                    `Task completed successfully: all FLP records for folderId "${input.folderId}" and its children have been queued to be synchronized.`
                );
            }

            /**
             *  Full update required. We need to:
             *
             *  - list cms models to collect their types, together with the default ones [FM_FILE_TYPE]
             *  - list all root folders
             *  - update the FLP records for the found folders and all its descendants.
             */
            if (input.type && input.type === "*") {
                // Some folder types are fixed: pages and files.
                const folderTypes = [FM_FILE_TYPE];

                // List all non-private models
                const modelsResult = await this.listModels.execute();
                if (modelsResult.isOk()) {
                    const models = modelsResult.value;
                    for (const model of models) {
                        folderTypes.push(`cms:${model.modelId}`);
                    }
                }

                for (const folderType of folderTypes) {
                    const result = await this.listFolders.execute({
                        where: {
                            type: folderType,
                            parentId: null
                        }
                    });
                    if (result.isFail()) {
                        await controller.logger.error({
                            message: `Failed to list root folders for type ${folderType}`,
                            data: {
                                type: folderType,
                                error: result.error
                            }
                        });
                        continue;
                    }

                    const { folders } = result.value;

                    for (const folder of folders) {
                        const triggered = await controller.task.trigger<IUpdateFlpTaskInput>({
                            definition: UPDATE_FLP_TASK_ID,
                            input: {
                                folder
                            }
                        });
                        if (triggered.isFail()) {
                            return controller.response.error(triggered.error);
                        }
                    }

                    await controller.logger.info({
                        message: `FLP Update task triggered for type ${folderType}`,
                        data: {
                            type: folderType
                        }
                    });
                }

                return controller.response.done(
                    `Task completed successfully: all FLP records have been queued to be synchronized.`
                );
            }

            /**
             * `type` provided in the task input. We need to:
             *
             * - list all root folders for the provided type
             * - update the FLP records for the found folders and all its descendants.
             */
            if (input.type) {
                const result = await this.listFolders.execute({
                    where: {
                        type: input.type!,
                        parentId: null
                    }
                });
                if (result.isFail()) {
                    return controller.response.error(result.error);
                }

                const { folders } = result.value;

                for (const folder of folders) {
                    const triggered = await controller.task.trigger<IUpdateFlpTaskInput>({
                        definition: UPDATE_FLP_TASK_ID,
                        input: {
                            folder
                        }
                    });
                    if (triggered.isFail()) {
                        return controller.response.error(triggered.error);
                    }
                }

                return controller.response.done(
                    `Task completed successfully: all FLP records for type "${input.type}" have been queued to be synchronized.`
                );
            }

            return controller.response.error(
                "Invalid input: please provide either `type` or `folderId`."
            );
        } catch (error) {
            return controller.response.error(error);
        }
    }
}

const SyncFlpTaskHandler = TaskHandler.createImplementation({
    implementation: SyncFlpTaskHandlerImpl,
    dependencies: [GetFolderUseCase, ListFoldersUseCase, ListModelsUseCase]
});

class SyncFlpTaskImpl implements TaskDefinition.Interface {
    public readonly id = SYNC_FLP_TASK_ID;
    public readonly title = "ACO - Sync FLP record";
    public readonly description =
        "Synchronizes the FLP catalog by updating the FLP record and its descendants.";
    public readonly databaseLogs = false;
    public readonly isPrivate = true;
    public readonly selfCleanup = ["onSuccess" as const, "onAbort" as const];

    handler = SyncFlpTaskHandler;
}

export const SyncFlpTask = TaskDefinition.createImplementation({
    implementation: SyncFlpTaskImpl,
    dependencies: []
});
