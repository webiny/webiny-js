import { EntryBeforeUpdateEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { ReviewTargetFolderChangeGuard } from "@webiny/workflows/api/features/review/ReviewTargetFolderChangeGuard/index.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";

class BlockFolderChangeWhileInReviewImpl implements EntryBeforeUpdateEventHandler.Interface {
    public constructor(private folderChangeGuard: ReviewTargetFolderChangeGuard.Interface) {}

    public async handle(event: EntryBeforeUpdateEventHandler.Event): Promise<void> {
        const { model, entry, original } = event.payload;
        if (entry.location?.folderId === original.location?.folderId) {
            return;
        }
        const namespace = CmsNamespace.forModel(model)?.toString();
        if (!namespace) {
            return;
        }

        const checked = await this.folderChangeGuard.check({
            model: namespace,
            targetId: original.entryId
        });
        if (checked.isFail()) {
            throw checked.error;
        }
    }
}

export const BlockFolderChangeWhileInReview = EntryBeforeUpdateEventHandler.createImplementation({
    implementation: BlockFolderChangeWhileInReviewImpl,
    dependencies: [ReviewTargetFolderChangeGuard]
});
