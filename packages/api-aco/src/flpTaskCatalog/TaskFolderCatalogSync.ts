import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/abstractions.js";
import { NotifyRecordChangeUseCase } from "@webiny/api-core/features/websockets/index.js";
import { FolderCatalogSync } from "~/features/flp/FolderCatalogSync/abstractions.js";
import { CreateFlpUseCase } from "~/features/flp/CreateFlp/abstractions.js";
import { FOLDER_RECORD_TYPE } from "~/features/folder/NotifyFolderChange/recordType.js";
import type { Folder } from "~/folder/folder.types.js";
import type { ICreateFlpTaskInput } from "~/types.js";
import type { IDeleteFlpTaskInput } from "~/types.js";
import type { IUpdateFlpTaskInput } from "~/types.js";
import { CREATE_FLP_TASK_ID } from "~/flp/tasks/index.js";
import { DELETE_FLP_TASK_ID } from "~/flp/tasks/index.js";
import { UPDATE_FLP_TASK_ID } from "~/flp/tasks/index.js";

/**
 * Keeps the FLP catalog in step by triggering the FLP tasks.
 *
 * Folder reads report permissions from the FLP records, which the tasks write later. So the create
 * and update tasks, not this class, tell the admin about the change, and they need to know whom to
 * tell. A change rewrites the folder's record and every descendant's.
 *
 * The folder change is already saved, so it stands even when a task cannot be triggered. The logged
 * error is then the only trace of why the catalog is behind.
 */
class TaskFolderCatalogSyncImpl implements FolderCatalogSync.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private tasks: TaskService.Interface,
        private logger: Logger.Interface,
        private createFlp: CreateFlpUseCase.Interface,
        private notifyRecordChange: NotifyRecordChangeUseCase.Interface
    ) {}

    async folderCreated(folder: Folder): Promise<void> {
        /* Create the FLP record right away. Until it exists, the folder's permissions load as
           empty, which means "public": anyone with access to the app could read the folder
           or change its permissions. It's a single write, so there's no need for a task. */
        let created = false;
        try {
            await this.createFlp.execute(folder);
            created = true;
        } catch (error) {
            this.logger.error(
                { error, folderId: folder.id },
                "Could not create the folder's FLP record, falling back to the task."
            );
        }

        if (created) {
            const notifyIdentityId = this.getNotifyIdentityId();
            if (notifyIdentityId) {
                try {
                    await this.notifyRecordChange.execute({
                        type: FOLDER_RECORD_TYPE,
                        id: folder.id,
                        change: "created",
                        identityId: notifyIdentityId
                    });
                } catch (error) {
                    this.logger.error(
                        { error, folderId: folder.id },
                        "Could not notify about the created folder."
                    );
                }
            }
            return;
        }

        // Fall back to the background task, which retries outside of this request.
        await this.trigger<ICreateFlpTaskInput>(
            CREATE_FLP_TASK_ID,
            { folder, notifyIdentityId: this.getNotifyIdentityId() },
            "Could not trigger the task that creates the folder's FLP record."
        );
    }

    async folderUpdated({ folder }: FolderCatalogSync.UpdatedParams): Promise<void> {
        await this.trigger<IUpdateFlpTaskInput>(
            UPDATE_FLP_TASK_ID,
            { folder, notifyIdentityId: this.getNotifyIdentityId() },
            "Could not trigger the task that updates the FLP records of the folder and its subtree."
        );
    }

    async folderDeleted(folder: Folder): Promise<void> {
        await this.trigger<IDeleteFlpTaskInput>(
            DELETE_FLP_TASK_ID,
            { folder },
            "Could not trigger the task that deletes the folder's FLP record."
        );
    }

    // Nobody to tell when no one is signed in, as in some system calls.
    private getNotifyIdentityId(): string | undefined {
        const identity = this.identityContext.getIdentity();
        if (identity.isAnonymous()) {
            return undefined;
        }
        return identity.id;
    }

    private async trigger<TInput extends { folder: Folder }>(
        definition: string,
        input: TInput,
        failureMessage: string
    ): Promise<void> {
        try {
            const result = await this.tasks.trigger<TInput>({ definition, input });
            if (result.isFail()) {
                this.logger.error(
                    { error: result.error, folderId: input.folder.id },
                    failureMessage
                );
            }
        } catch (error) {
            this.logger.error({ error, folderId: input.folder.id }, failureMessage);
        }
    }
}

export const TaskFolderCatalogSync = FolderCatalogSync.createImplementation({
    implementation: TaskFolderCatalogSyncImpl,
    dependencies: [
        IdentityContext,
        TaskService,
        Logger,
        CreateFlpUseCase,
        NotifyRecordChangeUseCase
    ]
});
