import { EntryAfterMoveEventHandler } from "@webiny/api-headless-cms/features/contentEntry/MoveEntry/index.js";
import { ROOT_FOLDER } from "@webiny/api-headless-cms/constants.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { SyncTargetFolderUseCase } from "@webiny/workflows/api/features/review/SyncTargetFolder/index.js";
import { PersistenceError } from "@webiny/workflows/api/domain/PersistenceError.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { CmsFolderType } from "~/shared/CmsFolderType.js";

class SyncReviewFolderOnEntryMoveImpl implements EntryAfterMoveEventHandler.Interface {
    public constructor(
        private syncTargetFolder: SyncTargetFolderUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: EntryAfterMoveEventHandler.Event): Promise<void> {
        const { model, entry, folderId } = event.payload;
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        const folderType = CmsFolderType.forModel(model.modelId).toString();

        try {
            const synced = await this.syncTargetFolder.execute({
                model: namespace,
                targetId: entry.entryId,
                folder: folderId && folderId !== ROOT_FOLDER ? folderId : null,
                folderType
            });
            if (synced.isFail()) {
                const err = PersistenceError.sourceOf(synced.error);
                this.logger.error(
                    {
                        err,
                        model: namespace,
                        targetId: entry.entryId
                    },
                    "Could not update the folder of the reviews of a moved entry."
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, model: namespace, targetId: entry.entryId },
                "Could not update the folder of the reviews of a moved entry."
            );
        }
    }
}

export const SyncReviewFolderOnEntryMove = EntryAfterMoveEventHandler.createImplementation({
    implementation: SyncReviewFolderOnEntryMoveImpl,
    dependencies: [SyncTargetFolderUseCase, Logger]
});
