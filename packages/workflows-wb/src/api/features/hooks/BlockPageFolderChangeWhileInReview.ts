import { PageBeforeUpdateEventHandler } from "@webiny/api-website-builder/features/pages/UpdatePage/index.js";
import { ReviewTargetFolderChangeGuard } from "@webiny/workflows/api/features/review/ReviewTargetFolderChangeGuard/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

class BlockPageFolderChangeWhileInReviewImpl implements PageBeforeUpdateEventHandler.Interface {
    public constructor(private folderChangeGuard: ReviewTargetFolderChangeGuard.Interface) {}

    public async handle(event: PageBeforeUpdateEventHandler.Event): Promise<void> {
        const { original, input } = event.payload;
        const location = input.data.location;
        if (!location || location.folderId === original.location?.folderId) {
            return;
        }

        const checked = await this.folderChangeGuard.check({
            model: WB_PAGE_NAMESPACE,
            targetId: original.entryId
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockPageFolderChangeWhileInReview = PageBeforeUpdateEventHandler.createImplementation(
    {
        implementation: BlockPageFolderChangeWhileInReviewImpl,
        dependencies: [ReviewTargetFolderChangeGuard]
    }
);
