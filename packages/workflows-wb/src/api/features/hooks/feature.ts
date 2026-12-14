import { createFeature } from "@webiny/feature/api";
import { RequireApprovedReviewOnPagePublish } from "./RequireApprovedReviewOnPagePublish.js";
import { BlockPageMoveWhileInReview } from "./BlockPageMoveWhileInReview.js";
import { BlockPageTrashWhileInReview } from "./BlockPageTrashWhileInReview.js";
import { BlockPageDeleteWhileInReview } from "./BlockPageDeleteWhileInReview.js";
import { DeleteReviewsOnPageDelete } from "./DeleteReviewsOnPageDelete.js";
import { BlockPageRevisionDeleteWhileInReview } from "./BlockPageRevisionDeleteWhileInReview.js";
import { DeleteReviewsOnPageRevisionDelete } from "./DeleteReviewsOnPageRevisionDelete.js";
import { BlockPageUpdateWhileInReview } from "./BlockPageUpdateWhileInReview.js";
import { BlockPageFolderChangeWhileInReview } from "./BlockPageFolderChangeWhileInReview.js";
import { SyncReviewFolderOnPageMove } from "./SyncReviewFolderOnPageMove.js";
import { SyncReviewFolderOnPageUpdate } from "./SyncReviewFolderOnPageUpdate.js";
import { NullReviewStateOnPageRevisionCreate } from "./NullReviewStateOnPageRevisionCreate.js";
import { NullReviewStateOnGraduatedVariantDecorator } from "./NullReviewStateOnGraduatedVariantDecorator.js";
import { RequireForcePublishOnVariantReadyDecorator } from "./RequireForcePublishOnVariantReadyDecorator.js";
import { OpenForcePublishScopeOnPagePublishDecorator } from "./OpenForcePublishScopeOnPagePublishDecorator.js";
import { OverrideReviewOnForcedPagePublish } from "./OverrideReviewOnForcedPagePublish.js";
import { RequireApprovedReviewOnPageSchedulePublishDecorator } from "~/api/features/scheduler/RequireApprovedReviewOnPageSchedulePublishDecorator.js";

/**
 * `wb.page` adapter rules on the Website Builder page events (R52). The page model publishes no
 * CMS entry events, so every page rule, the save block and the revision-create reset included,
 * listens here.
 */
export const WbHooksFeature = createFeature({
    name: "WebsiteBuilderWorkflows/Hooks",
    register(container) {
        container.register(RequireApprovedReviewOnPagePublish);
        // Force publish: the marker scope spans the page publish, and after it the review of a
        // force published page is marked overridden. The schedule decorator gets no override.
        container.registerDecorator(OpenForcePublishScopeOnPagePublishDecorator);
        container.register(OverrideReviewOnForcedPagePublish);
        container.register(BlockPageMoveWhileInReview);
        // The save block (R54), its folder-change twin (D84) and the new-revision reset (D59).
        container.register(BlockPageUpdateWhileInReview);
        container.register(BlockPageFolderChangeWhileInReview);
        // After a move or a folder-changing update, the reviews follow the page's folder.
        container.register(SyncReviewFolderOnPageMove);
        container.register(SyncReviewFolderOnPageUpdate);
        container.register(NullReviewStateOnPageRevisionCreate);
        // A graduated variant is a new revision created through the CMS directly (D59).
        container.registerDecorator(NullReviewStateOnGraduatedVariantDecorator);
        // Variants are not review targets; marking one ready needs force publish on a reviewed site.
        container.registerDecorator(RequireForcePublishOnVariantReadyDecorator);
        // Trash and delete (D134, R73) and review cleanup after a page delete (R56, R81).
        container.register(BlockPageTrashWhileInReview);
        container.register(BlockPageDeleteWhileInReview);
        container.register(DeleteReviewsOnPageDelete);
        // The page revision delete (R235): the same block and cleanup for one revision.
        container.register(BlockPageRevisionDeleteWhileInReview);
        container.register(DeleteReviewsOnPageRevisionDelete);
        // Scheduling a page publish needs what publishing needs (the workflows engine registers the
        // rule); without the scheduler nothing is decorated.
        container.registerDecorator(RequireApprovedReviewOnPageSchedulePublishDecorator);
    }
});
