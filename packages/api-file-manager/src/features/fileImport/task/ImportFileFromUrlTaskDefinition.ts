import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { FileImport } from "~/domain/fileImport/FileImport.js";
import { ImportFileFromUrlTaskHandler } from "./ImportFileFromUrlTaskHandler.js";

/**
 * A file import, run in the background: a download can take longer than an API request may (API
 * Gateway gives up after about 30 seconds). Kept when it finishes, so `getFileImport` can report it.
 */
class ImportFileFromUrlTaskDefinitionImpl implements TaskDefinition.Interface {
    public readonly id = FileImport.TASK_DEFINITION_ID;
    public readonly title = "Import a file from a URL";
    public readonly description = "Downloads a file from a public https URL into File Manager.";
    public readonly maxIterations = 1;
    public readonly isPrivate = true;
    public readonly databaseLogs = false;
    public readonly selfCleanup = "never" as const;

    public readonly handler: TaskDefinition.Interface["handler"] = ImportFileFromUrlTaskHandler;
}

export const ImportFileFromUrlTaskDefinition = TaskDefinition.createImplementation({
    implementation: ImportFileFromUrlTaskDefinitionImpl,
    dependencies: []
});
