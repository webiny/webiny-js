import { PageAfterUpdateEventHandler } from "@webiny/api-website-builder/features/pages/UpdatePage/index.js";
import { ROOT_FOLDER } from "@webiny/api-website-builder/constants.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { SyncTargetFolderUseCase } from "@webiny/workflows/api/features/review/SyncTargetFolder/index.js";
import { PersistenceError } from "@webiny/workflows/api/domain/PersistenceError.js";
import { WB_PAGE_FOLDER_TYPE } from "~/api/constants.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

/**
 * A page update can carry a new `location`, which relocates the page without `MovePage`. When it
 * changed the folder, this writes the new folder into the page's active reviews, like
 * `SyncReviewFolderOnPageMove`. A failure (a failed result or a throw) is logged, not thrown: the
 * page is already updated (R81).
 */
class SyncReviewFolderOnPageUpdateImpl implements PageAfterUpdateEventHandler.Interface {
    public constructor(
        private syncTargetFolder: SyncTargetFolderUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: PageAfterUpdateEventHandler.Event): Promise<void> {
        const { original, page } = event.payload;
        const folderId = page.location?.folderId;
        if (folderId === original.location?.folderId) {
            return;
        }

        try {
            const synced = await this.syncTargetFolder.execute({
                model: WB_PAGE_NAMESPACE,
                targetId: original.entryId,
                folder: folderId && folderId !== ROOT_FOLDER ? folderId : null,
                folderType: WB_PAGE_FOLDER_TYPE
            });
            if (synced.isFail()) {
                const err = PersistenceError.sourceOf(synced.error);
                this.logger.error(
                    {
                        err,
                        model: WB_PAGE_NAMESPACE,
                        targetId: original.entryId
                    },
                    "Could not update the folder of the reviews of an updated page."
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, model: WB_PAGE_NAMESPACE, targetId: original.entryId },
                "Could not update the folder of the reviews of an updated page."
            );
        }
    }
}

export const SyncReviewFolderOnPageUpdate = PageAfterUpdateEventHandler.createImplementation({
    implementation: SyncReviewFolderOnPageUpdateImpl,
    dependencies: [SyncTargetFolderUseCase, Logger]
});
