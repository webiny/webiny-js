import { EntryAfterMoveEventHandler } from "@webiny/api-headless-cms/features/contentEntry/MoveEntry/index.js";
import { ROOT_FOLDER } from "@webiny/api-headless-cms/constants.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { SyncTargetFolderUseCase } from "@webiny/workflows/api/features/review/SyncTargetFolder/index.js";
import { PersistenceError } from "@webiny/workflows/api/domain/PersistenceError.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { CmsFolderType } from "~/shared/CmsFolderType.js";

/**
 * Writes the entry's new folder into its active reviews after a move, so the review lists filter
 * them by the folder the entry is in now. Public CMS models only (`cms.*`, folder type
 * `cms:<modelId>`), bound or not: reviews outlive an unbind. Website Builder pages move through
 * this use case too, but their adapter syncs them on its own page event with the page folder type.
 * The page model is private and has its lifecycle events off, so no CMS events fire for pages: the
 * CMS handlers handle `cms.*` models only.
 * Bulk move moves one entry at a time through the move use case, so it is covered too. A failure (a
 * failed result or a throw) is logged, not thrown: the entry is already moved, and a throw would
 * make the use case report a failed move (R81).
 */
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
