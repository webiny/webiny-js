import { PageBeforeMoveEventHandler } from "@webiny/api-website-builder/features/pages/MovePage/index.js";
import { ReviewTargetRemovalGuard } from "@webiny/workflows/api/features/review/ReviewTargetRemovalGuard/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

class BlockPageMoveWhileInReviewImpl implements PageBeforeMoveEventHandler.Interface {
    public constructor(private removalGuard: ReviewTargetRemovalGuard.Interface) {}

    public async handle(event: PageBeforeMoveEventHandler.Event): Promise<void> {
        const { original } = event.payload;

        const checked = await this.removalGuard.check({
            model: WB_PAGE_NAMESPACE,
            targetIds: [original.entryId],
            action: "move"
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockPageMoveWhileInReview = PageBeforeMoveEventHandler.createImplementation({
    implementation: BlockPageMoveWhileInReviewImpl,
    dependencies: [ReviewTargetRemovalGuard]
});
