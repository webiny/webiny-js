import { Result } from "@webiny/feature/api";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { GetTaskUseCase } from "@webiny/background-tasks/api/features/GetTask/abstractions.js";
import { ListTasksUseCase } from "@webiny/background-tasks/api/features/ListTasks/abstractions.js";
import { FileImport } from "~/domain/fileImport/FileImport.js";
import type { ImportFileFromUrlTaskInput } from "~/domain/fileImport/types.js";
import { FileImportNotFoundError } from "~/domain/fileImport/errors.js";
import { FileImportPersistenceError } from "~/domain/fileImport/errors.js";
import { FileImportRepository as Abstraction } from "./abstractions.js";
import { FileImportTaskMapper } from "./FileImportTaskMapper.js";

// More than any user can have running, so the ones of the user asking are among them.
const ACTIVE_LIST_LIMIT = 100;

class BackgroundTaskFileImportRepositoryImpl implements Abstraction.Interface {
    constructor(
        private taskService: TaskService.Interface,
        private getTask: GetTaskUseCase.Interface,
        private listTasks: ListTasksUseCase.Interface
    ) {}

    async start(input: ImportFileFromUrlTaskInput) {
        const triggered = await this.taskService.trigger({
            definition: FileImport.TASK_DEFINITION_ID,
            name: "Import a file from a URL",
            input
        });
        if (triggered.isFail()) {
            return Result.fail(FileImportPersistenceError.from(triggered.error));
        }

        const dto = FileImportTaskMapper.toDto(triggered.value);
        const fileImport = FileImport.fromTask(dto);
        if (!fileImport) {
            const error = new FileImportPersistenceError("The import task wasn't started.");
            return Result.fail(error);
        }
        return Result.ok(fileImport);
    }

    async get(id: string) {
        const task = await this.getTask.execute(id);
        if (task.isFail()) {
            if (task.error.code === "BackgroundTasks/Task/NotFoundError") {
                return Result.fail(new FileImportNotFoundError(id));
            }
            return Result.fail(FileImportPersistenceError.from(task.error));
        }

        const dto = FileImportTaskMapper.toDto(task.value);
        const fileImport = FileImport.fromTask(dto);
        if (!fileImport) {
            return Result.fail(new FileImportNotFoundError(id));
        }
        return Result.ok(fileImport);
    }

    async listActive(identityId: string) {
        const listed = await this.listTasks.execute({
            where: {
                definitionId: FileImport.TASK_DEFINITION_ID,
                taskStatus_in: ["pending", "running"]
            },
            limit: ACTIVE_LIST_LIMIT
        });
        if (listed.isFail()) {
            return Result.fail(FileImportPersistenceError.from(listed.error));
        }

        const active: FileImport[] = [];
        for (const task of listed.value.items) {
            const dto = FileImportTaskMapper.toDto(task);
            const fileImport = FileImport.fromTask(dto);
            if (fileImport && fileImport.isActive() && fileImport.isStartedBy(identityId)) {
                active.push(fileImport);
            }
        }
        return Result.ok(active);
    }
}

export const BackgroundTaskFileImportRepository = Abstraction.createImplementation({
    implementation: BackgroundTaskFileImportRepositoryImpl,
    dependencies: [TaskService, GetTaskUseCase, ListTasksUseCase]
});
