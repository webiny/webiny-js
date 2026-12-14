/** What the import task is started with. */
export interface ImportFileFromUrlTaskInput {
    url: string;
    name?: string;
    folderId?: string;
}

/** What the import task stores when it finished: the File it created. */
export interface ImportFileFromUrlTaskOutput {
    fileId?: string;
    url?: string;
    error?: {
        message: string;
        code?: string | null;
    };
    [key: string]: any;
}

/** A stored import task, as much of it as an import needs. */
export interface FileImportTaskDto {
    id: string;
    definitionId: string;
    // The background task's status: pending, running, success, failed or aborted.
    taskStatus: string;
    createdBy: { id: string };
    output?: ImportFileFromUrlTaskOutput;
}

/** What `importFileFromUrl` and `getFileImport` answer with. */
export interface FileImportDto {
    id: string;
    status: "running" | "done" | "failed";
    // Only when `done`.
    file?: {
        id: string;
        name: string;
        type: string;
        size: number;
        url: string;
    };
    // Only when `failed`.
    error?: string;
}
