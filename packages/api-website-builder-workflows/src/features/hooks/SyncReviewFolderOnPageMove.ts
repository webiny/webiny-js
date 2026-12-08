import { PageAfterMoveEventHandler } from "@webiny/api-website-builder/features/pages/MovePage/index.js";
import { ROOT_FOLDER } from "@webiny/api-website-builder/constants.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { SyncTargetFolderUseCase } from "@webiny/api-workflows/features/review/SyncTargetFolder/index.js";
import { hasErrorSource } from "@webiny/api-workflows/domain/hasErrorSource.js";
import { WB_PAGE_FOLDER_TYPE } from "~/constants.js";
import { WB_PAGE_NAMESPACE } from "~/constants.js";

/**
 * Writes the page's new folder into its active reviews after a move, so the review lists filter
 * them by the folder the page is in now. Runs whether or not a pages workflow is bound: reviews
 * outlive an unbind. A failure (a failed result or a throw) is logged, not thrown: the page is
 * already moved (R81).
 */
class SyncReviewFolderOnPageMoveImpl implements PageAfterMoveEventHandler.Interface {
    public constructor(
        private syncTargetFolder: SyncTargetFolderUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    public async handle(event: PageAfterMoveEventHandler.Event): Promise<void> {
        const { original, input } = event.payload;
        const folderId = input.folderId;

        try {
            const synced = await this.syncTargetFolder.execute({
                model: WB_PAGE_NAMESPACE,
                targetId: original.entryId,
                folder: folderId && folderId !== ROOT_FOLDER ? folderId : null,
                folderType: WB_PAGE_FOLDER_TYPE
            });
            if (synced.isFail()) {
                const err = hasErrorSource(synced.error) ? synced.error.source : synced.error;
                this.logger.error(
                    {
                        err,
                        model: WB_PAGE_NAMESPACE,
                        targetId: original.entryId
                    },
                    "Could not update the folder of the reviews of a moved page."
                );
            }
        } catch (error) {
            this.logger.error(
                { err: error, model: WB_PAGE_NAMESPACE, targetId: original.entryId },
                "Could not update the folder of the reviews of a moved page."
            );
        }
    }
}

export const SyncReviewFolderOnPageMove = PageAfterMoveEventHandler.createImplementation({
    implementation: SyncReviewFolderOnPageMoveImpl,
    dependencies: [SyncTargetFolderUseCase, Logger]
});
