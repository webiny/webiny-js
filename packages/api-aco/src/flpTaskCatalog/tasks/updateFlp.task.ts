import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { UPDATE_FLP_TASK_ID } from "~/flp/tasks/index.js";
import { type IUpdateFlpTaskInput } from "~/types.js";
import { UpdateFlpUseCase } from "~/features/flp/UpdateFlp/abstractions.js";
import { NotifyRecordChangeUseCase } from "@webiny/api-core/features/websockets/index.js";
import { FOLDER_RECORD_TYPE } from "~/features/folder/NotifyFolderChange/recordType.js";

class UpdateFlpTaskHandlerImpl implements TaskHandler.Interface<IUpdateFlpTaskInput> {
    public constructor(
        private updateFlp: UpdateFlpUseCase.Interface,
        private notifyRecordChange: NotifyRecordChangeUseCase.Interface
    ) {}

    async run({ input, controller }: TaskHandler.RunParams<IUpdateFlpTaskInput>) {
        try {
            if (controller.runtime.isAborted()) {
                return controller.response.aborted();
            }

            /*
             * `response.continue()` only builds the result; it does nothing until the task returns
             * it. Returning `done` regardless used to drop the continuation, leaving the rest of a
             * large subtree with its old permissions.
             */
            let continuation: ReturnType<typeof controller.response.continue> | undefined;

            await this.updateFlp.execute({
                folder: input.folder,
                completed: input.completed,
                isCloseToTimeout: controller.runtime.isCloseToTimeout,
                handleTimeout: completed => {
                    continuation = controller.response.continue({ ...input, completed });
                }
            });

            if (continuation) {
                return continuation;
            }

            // Only the last run tells the admin: before it, part of the subtree is still stale.
            if (input.notifyIdentityId) {
                await this.notifyRecordChange.execute({
                    type: FOLDER_RECORD_TYPE,
                    id: input.folder.id,
                    change: "updated",
                    identityId: input.notifyIdentityId
                });
            }

            return controller.response.done("Task done: FLP record updated.");
        } catch (error) {
            return controller.response.error(error);
        }
    }
}

const UpdateFlpTaskHandler = TaskHandler.createImplementation({
    implementation: UpdateFlpTaskHandlerImpl,
    dependencies: [UpdateFlpUseCase, NotifyRecordChangeUseCase]
});

class UpdateFlpTaskImpl implements TaskDefinition.Interface {
    public readonly id = UPDATE_FLP_TASK_ID;
    public readonly title = "ACO - Update FLP record";
    public readonly description =
        "Synchronizes the FLP catalog by updating the FLP record and its descendants based on the provided folder.";
    public readonly databaseLogs = false;
    public readonly isPrivate = true;
    public readonly selfCleanup = ["onSuccess" as const, "onAbort" as const];

    handler = UpdateFlpTaskHandler;
}

export const UpdateFlpTask = TaskDefinition.createImplementation({
    implementation: UpdateFlpTaskImpl,
    dependencies: []
});
