import type { FileImportTaskDto } from "./types.js";

export type FileImportStatus = "running" | "done" | "failed";

/**
 * One import of a file from a URL, as the background task that runs it reports it. Its ID is the
 * task's ID.
 */
export class FileImport {
    static readonly TASK_DEFINITION_ID = "fileManagerImportFileFromUrl";

    private constructor(private readonly task: FileImportTaskDto) {}

    /** `null` when the task isn't an import. */
    static fromTask(task: FileImportTaskDto): FileImport | null {
        if (task.definitionId !== FileImport.TASK_DEFINITION_ID) {
            return null;
        }
        return new FileImport(task);
    }

    get id(): string {
        return this.task.id;
    }

    get status(): FileImportStatus {
        if (this.task.taskStatus === "success") {
            return "done";
        }
        if (this.task.taskStatus === "failed" || this.task.taskStatus === "aborted") {
            return "failed";
        }
        return "running";
    }

    /** The File it created, once it's done. */
    get fileId(): string | null {
        return this.task.output?.fileId || null;
    }

    /** Why it failed, for the agent or person who started it. */
    get errorMessage(): string {
        if (this.task.taskStatus === "aborted") {
            return "The import was stopped before it finished.";
        }
        return this.task.output?.error?.message || "The import failed.";
    }

    isStartedBy(identityId: string): boolean {
        return this.task.createdBy?.id === identityId;
    }

    isActive(): boolean {
        return this.status === "running";
    }
}
