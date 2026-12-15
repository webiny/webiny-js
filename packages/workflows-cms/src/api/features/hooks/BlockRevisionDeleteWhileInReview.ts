import { EntryRevisionBeforeDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntryRevision/index.js";
import { ReviewTargetRemovalGuard } from "@webiny/workflows/api/features/review/ReviewTargetRemovalGuard/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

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
