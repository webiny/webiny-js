import { EntryBeforeDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { ReviewTargetRemovalGuard } from "@webiny/workflows/api/features/review/ReviewTargetRemovalGuard/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

class BlockDeleteWhileInReviewImpl implements EntryBeforeDeleteEventHandler.Interface {
    public constructor(private removalGuard: ReviewTargetRemovalGuard.Interface) {}

    public async handle(event: EntryBeforeDeleteEventHandler.Event): Promise<void> {
        const { model, entry, permanent } = event.payload;
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        const checked = await this.removalGuard.check({
            model: namespace,
            targetIds: [entry.entryId],
            action: permanent ? "delete" : "trash"
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockDeleteWhileInReview = EntryBeforeDeleteEventHandler.createImplementation({
    implementation: BlockDeleteWhileInReviewImpl,
    dependencies: [ReviewTargetRemovalGuard]
});
