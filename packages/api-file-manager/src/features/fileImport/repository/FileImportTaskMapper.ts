import type { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import type { FileImportTaskDto } from "~/domain/fileImport/types.js";
import type { ImportFileFromUrlTaskOutput } from "~/domain/fileImport/types.js";

/** A background task, as much of it as an import needs. */
export class FileImportTaskMapper {
    static toDto(task: TaskService.Task<any, any>): FileImportTaskDto {
        const output: ImportFileFromUrlTaskOutput | undefined = task.output;
        return {
            id: task.id,
            definitionId: task.definitionId,
            taskStatus: task.taskStatus,
            createdBy: { id: task.createdBy?.id },
            output
        };
    }
}
