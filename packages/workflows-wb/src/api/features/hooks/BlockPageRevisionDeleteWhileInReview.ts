import { PageRevisionBeforeDeleteEventHandler } from "@webiny/api-website-builder/features/pages/DeletePageRevision/index.js";
import { ReviewTargetRemovalGuard } from "@webiny/workflows/api/features/review/ReviewTargetRemovalGuard/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

/*
 * Deleting one revision of a page is refused while that revision's review is in progress (D134,
 * R73, R235). Deleting the only revision also publishes the page-delete event, which
 * `BlockPageDeleteWhileInReview` guards with the same error.
 *
 * The CMS revision hooks ignore the private page model (A87), so only this one runs for pages.
 */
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
