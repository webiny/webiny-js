import { PageBeforeDeleteEventHandler } from "@webiny/api-website-builder/features/pages/DeletePage/index.js";
import { ReviewTargetRemovalGuard } from "@webiny/workflows/api/features/review/ReviewTargetRemovalGuard/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

/**
 * Deleting a page from the trash is refused while a review is in progress (D134, R73). A page
 * cannot reach the trash with one (`BlockPageTrashWhileInReview`), so this only guards races.
 *
 * Pages are private: they are not exposed through CMS GraphQL, so only programmatic CMS calls on
 * the page model bypass this rule.
 */
class BlockPageDeleteWhileInReviewImpl implements PageBeforeDeleteEventHandler.Interface {
    public constructor(private removalGuard: ReviewTargetRemovalGuard.Interface) {}

    public async handle(event: PageBeforeDeleteEventHandler.Event): Promise<void> {
        const { page } = event.payload;
        const checked = await this.removalGuard.check({
            model: WB_PAGE_NAMESPACE,
            targetIds: [page.entryId],
            action: "delete"
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockPageDeleteWhileInReview = PageBeforeDeleteEventHandler.createImplementation({
    implementation: BlockPageDeleteWhileInReviewImpl,
    dependencies: [ReviewTargetRemovalGuard]
});
