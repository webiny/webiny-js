import { PageBeforeMoveEventHandler } from "@webiny/api-website-builder/features/pages/MovePage/index.js";
import { ReviewTargetRemovalGuard } from "@webiny/workflows/api/features/review/ReviewTargetRemovalGuard/index.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";

/**
 * Move rule of the `wb.page` adapter (spec 9.3, D84, R55). WB `MovePage` writes through
 * `MoveEntryRepository`, so no CMS move event fires; this listens to the page event. Only with a
 * pages workflow bound; any revision in review blocks (A24); lookup failures block.
 */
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
