import { PageBeforeUpdateEventHandler } from "@webiny/api-website-builder/features/pages/UpdatePage/index.js";
import { ReviewTargetUpdateGuard } from "@webiny/workflows/api/features/review/ReviewTargetUpdateGuard/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

class BlockPageUpdateWhileInReviewImpl implements PageBeforeUpdateEventHandler.Interface {
    public constructor(private updateGuard: ReviewTargetUpdateGuard.Interface) {}

    public async handle(event: PageBeforeUpdateEventHandler.Event): Promise<void> {
        const { original } = event.payload;

        const checked = await this.updateGuard.check({
            model: WB_PAGE_NAMESPACE,
            targetRevisionId: original.id
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockPageUpdateWhileInReview = PageBeforeUpdateEventHandler.createImplementation({
    implementation: BlockPageUpdateWhileInReviewImpl,
    dependencies: [ReviewTargetUpdateGuard]
});
