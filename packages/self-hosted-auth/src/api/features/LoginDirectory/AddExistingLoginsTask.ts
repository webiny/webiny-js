// Gives the task controller its `response` and `runtime`.
import "@webiny/background-tasks/api/features/TaskController/augmentation.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ADD_EXISTING_LOGINS_TASK } from "./abstractions.js";
import { ExistingLoginsIndexer } from "./abstractions.js";

class AddExistingLoginsTaskHandlerImpl implements TaskHandler.Interface {
    public constructor(private readonly indexer: ExistingLoginsIndexer.Interface) {}

    public async run({ input, controller }: TaskHandler.RunParams) {
        const { runtime, response } = controller;
        const indexed = await this.indexer.index({
            shouldPause: () => runtime.isAborted() || runtime.isCloseToTimeout()
        });
        if (indexed.isFail()) {
            return response.error(indexed.error);
        }
        if (runtime.isAborted()) {
            return response.aborted();
        }
        // The place is saved in root's map, not in the input.
        return indexed.value === "paused" ? response.continue(input) : response.done();
    }
}

const AddExistingLoginsTaskHandler = TaskHandler.createImplementation({
    implementation: AddExistingLoginsTaskHandlerImpl,
    dependencies: [ExistingLoginsIndexer]
});

class AddExistingLoginsTaskImpl implements TaskDefinition.Interface {
    public readonly id = ADD_EXISTING_LOGINS_TASK;
    public readonly title = "Add existing logins";
    public readonly description =
        "Adds the logins from before an upgrade to the map that tells which tenant an email is in.";
    public readonly isPrivate = true;
    public readonly databaseLogs = false;
    // The indexer logs what fails, and the next sign-ins start the task again.
    public readonly selfCleanup = "always" as const;
    public readonly handler = AddExistingLoginsTaskHandler;
}

export const AddExistingLoginsTask = TaskDefinition.createImplementation({
    implementation: AddExistingLoginsTaskImpl,
    dependencies: []
});
