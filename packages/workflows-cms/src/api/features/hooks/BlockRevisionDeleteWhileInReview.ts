import { EntryRevisionBeforeDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntryRevision/index.js";
import { ReviewTargetRemovalGuard } from "@webiny/workflows/api/features/review/ReviewTargetRemovalGuard/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

/**
 * Deleting one revision is refused while that revision's review is in progress (D134, R73).
 * Deleting the only revision deletes the entry, which `BlockDeleteWhileInReview` guards.
 */
class BlockRevisionDeleteWhileInReviewImpl
    implements EntryRevisionBeforeDeleteEventHandler.Interface
{
    public constructor(private removalGuard: ReviewTargetRemovalGuard.Interface) {}

    public async handle(event: EntryRevisionBeforeDeleteEventHandler.Event): Promise<void> {
        const { model, entry } = event.payload;
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        const checked = await this.removalGuard.check({
            model: namespace,
            targetIds: [entry.entryId],
            targetRevisionId: entry.id,
            action: "delete"
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockRevisionDeleteWhileInReview =
    EntryRevisionBeforeDeleteEventHandler.createImplementation({
        implementation: BlockRevisionDeleteWhileInReviewImpl,
        dependencies: [ReviewTargetRemovalGuard]
    });
