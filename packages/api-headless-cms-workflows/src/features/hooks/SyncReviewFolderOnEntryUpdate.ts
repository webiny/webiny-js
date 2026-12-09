import { EntryAfterUpdateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { ROOT_FOLDER } from "@webiny/api-headless-cms/constants.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { SyncTargetFolderUseCase } from "@webiny/api-workflows/features/review/SyncTargetFolder/index.js";
import { hasErrorSource } from "@webiny/api-workflows/domain/hasErrorSource.js";
import { getCmsNamespace } from "~/utils/appName.js";
import { toCmsFolderType } from "~/utils/folderType.js";

/**
 * An update can relocate the entry (`UpdateEntryDataFactory` sets `location` from
 * `wbyAco_location`) without a move event. When it changed the folder, this writes the new folder
 * into the entry's active reviews, like `SyncReviewFolderOnEntryMove`: public CMS models only,
 * bound or not. A failure (a failed result or a throw) is logged, not thrown: the entry is already
 * updated (R81).
 */
class SyncReviewFolderOnEntryUpdateImpl implements EntryAfterUpdateEventHandler.Interface {
    public constructor(
        private syncTargetFolder: SyncTargetFolderUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: EntryAfterUpdateEventHandler.Event): Promise<void> {
        const { model, entry, original } = event.payload;
        const folderId = entry.location?.folderId;
        if (folderId === original.location?.folderId) {
            return;
        }
        const namespace = getCmsNamespace(model);
        if (!namespace) {
            return;
        }

        const folderType = toCmsFolderType(model.modelId);

        try {
            const synced = await this.syncTargetFolder.execute({
                model: namespace,
                targetId: original.entryId,
                folder: folderId && folderId !== ROOT_FOLDER ? folderId : null,
                folderType
            });
            if (synced.isFail()) {
                const err = hasErrorSource(synced.error) ? synced.error.source : synced.error;
                this.logger.error(
                    {
                        err,
                        model: namespace,
                        targetId: original.entryId
                    },
                    "Could not update the folder of the reviews of an updated entry."
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, model: namespace, targetId: original.entryId },
                "Could not update the folder of the reviews of an updated entry."
            );
        }
    }
}

export const SyncReviewFolderOnEntryUpdate = EntryAfterUpdateEventHandler.createImplementation({
    implementation: SyncReviewFolderOnEntryUpdateImpl,
    dependencies: [SyncTargetFolderUseCase, Logger]
});
