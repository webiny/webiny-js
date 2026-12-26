import { PageBeforeTrashEventHandler } from "@webiny/api-website-builder/features/pages/TrashPage/index.js";
import { ReviewTargetRemovalGuard } from "@webiny/workflows/api/features/review/ReviewTargetRemovalGuard/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

class BlockPageTrashWhileInReviewImpl implements PageBeforeTrashEventHandler.Interface {
    public constructor(private removalGuard: ReviewTargetRemovalGuard.Interface) {}

    public async handle(event: PageBeforeTrashEventHandler.Event): Promise<void> {
        const { page } = event.payload;
        const checked = await this.removalGuard.check({
            model: WB_PAGE_NAMESPACE,
            targetIds: [page.entryId],
            action: "trash"
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockPageTrashWhileInReview = PageBeforeTrashEventHandler.createImplementation({
    implementation: BlockPageTrashWhileInReviewImpl,
    dependencies: [ReviewTargetRemovalGuard]
});
