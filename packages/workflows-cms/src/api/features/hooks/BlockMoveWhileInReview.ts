import { EntryBeforeMoveEventHandler } from "@webiny/api-headless-cms/features/contentEntry/MoveEntry/index.js";
import { ReviewTargetRemovalGuard } from "@webiny/workflows/api/features/review/ReviewTargetRemovalGuard/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

class BlockMoveWhileInReviewImpl implements EntryBeforeMoveEventHandler.Interface {
    public constructor(private removalGuard: ReviewTargetRemovalGuard.Interface) {}

    public async handle(event: EntryBeforeMoveEventHandler.Event): Promise<void> {
        const { model, entry } = event.payload;
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        const checked = await this.removalGuard.check({
            model: namespace,
            targetIds: [entry.entryId],
            action: "move"
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockMoveWhileInReview = EntryBeforeMoveEventHandler.createImplementation({
    implementation: BlockMoveWhileInReviewImpl,
    dependencies: [ReviewTargetRemovalGuard]
});
