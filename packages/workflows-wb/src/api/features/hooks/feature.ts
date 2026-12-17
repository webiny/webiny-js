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

export const WbHooksFeature = createFeature({
    name: "WebsiteBuilderWorkflows/Hooks",
    register(container) {
        container.register(RequireApprovedReviewOnPagePublish);
        container.registerDecorator(OpenForcePublishScopeOnPagePublishDecorator);
        container.register(OverrideReviewOnForcedPagePublish);
        container.register(BlockPageMoveWhileInReview);
        container.register(BlockPageUpdateWhileInReview);
        container.register(BlockPageFolderChangeWhileInReview);
        container.register(SyncReviewFolderOnPageMove);
        container.register(SyncReviewFolderOnPageUpdate);
        container.register(NullReviewStateOnPageRevisionCreate);
        container.registerDecorator(NullReviewStateOnGraduatedVariantDecorator);
        container.registerDecorator(RequireForcePublishOnVariantReadyDecorator);
        container.register(BlockPageTrashWhileInReview);
        container.register(BlockPageDeleteWhileInReview);
        container.register(DeleteReviewsOnPageDelete);
        container.register(BlockPageRevisionDeleteWhileInReview);
        container.register(DeleteReviewsOnPageRevisionDelete);
        container.registerDecorator(RequireApprovedReviewOnPageSchedulePublishDecorator);
    }
});
