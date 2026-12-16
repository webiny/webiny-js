import { PageRevisionBeforeDeleteEventHandler } from "@webiny/api-website-builder/features/pages/DeletePageRevision/index.js";
import { ReviewTargetRemovalGuard } from "@webiny/workflows/api/features/review/ReviewTargetRemovalGuard/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

class BlockPageRevisionDeleteWhileInReviewImpl
    implements PageRevisionBeforeDeleteEventHandler.Interface
{
    public constructor(private removalGuard: ReviewTargetRemovalGuard.Interface) {}

    public async handle(event: PageRevisionBeforeDeleteEventHandler.Event): Promise<void> {
        const { page } = event.payload;
        const checked = await this.removalGuard.check({
            model: WB_PAGE_NAMESPACE,
            targetIds: [page.entryId],
            targetRevisionId: page.id,
            action: "delete"
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockPageRevisionDeleteWhileInReview =
    PageRevisionBeforeDeleteEventHandler.createImplementation({
        implementation: BlockPageRevisionDeleteWhileInReviewImpl,
        dependencies: [ReviewTargetRemovalGuard]
    });
