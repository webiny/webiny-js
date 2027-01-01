import type {} from "@webiny/background-tasks/api/features/TaskController/augmentation.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";

class SettledFolderTaskHandlerImpl implements TaskHandler.Interface {
    public async run({ controller }: TaskHandler.RunParams) {
        return controller.response.done("Folder permissions are up to date on this storage.");
    }
}

const SettledFolderTaskHandler = TaskHandler.createImplementation({
    implementation: SettledFolderTaskHandlerImpl,
    dependencies: []
});

/*
 * The other storages update folder permissions in background tasks, and here every folder save does. A
 * tenant that is moved here can bring such a task along: it has nothing left to do, and has to end.
 */
export const createSettledFolderTask = (id: string) => {
    class SettledFolderTask implements TaskDefinition.Interface {
        public readonly id = id;
        public readonly title = "ACO - Folder permissions";
        public readonly isPrivate = true;
        public readonly databaseLogs = false;
        public readonly selfCleanup = "always" as const;
        public readonly handler = SettledFolderTaskHandler;
    }
    return TaskDefinition.createImplementation({
        implementation: SettledFolderTask,
        dependencies: []
    });
};
