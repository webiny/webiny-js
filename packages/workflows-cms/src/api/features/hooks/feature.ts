import { createFeature } from "@webiny/feature/api";
import { NullReviewStateOnRevisionCreate } from "./NullReviewStateOnRevisionCreate.js";
import { BlockUpdateWhileInReview } from "./BlockUpdateWhileInReview.js";
import { RequireApprovedReviewOnPublish } from "./RequireApprovedReviewOnPublish.js";
import { RequireApprovedReviewOnRepublish } from "./RequireApprovedReviewOnRepublish.js";
import { RequireApprovedReviewOnCreatePublished } from "./RequireApprovedReviewOnCreatePublished.js";
import { RequireApprovedReviewOnRevisionCreatePublished } from "./RequireApprovedReviewOnRevisionCreatePublished.js";
import { OverrideReviewOnForcedPublish } from "./OverrideReviewOnForcedPublish.js";
import { OverrideReviewOnForcedRepublish } from "./OverrideReviewOnForcedRepublish.js";
import { BlockMoveWhileInReview } from "./BlockMoveWhileInReview.js";
import { BlockFolderChangeWhileInReview } from "./BlockFolderChangeWhileInReview.js";
import { SyncReviewFolderOnEntryMove } from "./SyncReviewFolderOnEntryMove.js";
import { SyncReviewFolderOnEntryUpdate } from "./SyncReviewFolderOnEntryUpdate.js";
import { BlockDeleteWhileInReview } from "./BlockDeleteWhileInReview.js";
import { BlockRevisionDeleteWhileInReview } from "./BlockRevisionDeleteWhileInReview.js";
import { BlockDeleteMultipleWhileInReview } from "./BlockDeleteMultipleWhileInReview.js";
import { DeleteReviewsOnEntryDelete } from "./DeleteReviewsOnEntryDelete.js";
import { DeleteReviewsOnRevisionDelete } from "./DeleteReviewsOnRevisionDelete.js";
import { DeleteReviewsOnEntriesDeleteMultiple } from "./DeleteReviewsOnEntriesDeleteMultiple.js";
import { DeleteModelBoundToWorkflowDecorator } from "./DeleteModelBoundToWorkflowDecorator.js";
import { FullyDeleteModelBoundToWorkflowDecorator } from "./FullyDeleteModelBoundToWorkflowDecorator.js";
import { DeleteModelTaskBoundToWorkflowDecorator } from "./DeleteModelTaskBoundToWorkflowDecorator.js";
import { OpenForcePublishScopeOnPublishDecorator } from "~/api/features/publishRule/OpenForcePublishScopeOnPublishDecorator.js";
import { OpenForcePublishScopeOnRepublishDecorator } from "~/api/features/publishRule/OpenForcePublishScopeOnRepublishDecorator.js";
import { RequireApprovedReviewOnSchedulePublishDecorator } from "~/api/features/scheduler/RequireApprovedReviewOnSchedulePublishDecorator.js";

export const CmsHooksFeature = createFeature({
    name: "CmsWorkflows/Hooks",
    register(container) {
        container.register(NullReviewStateOnRevisionCreate);
        container.register(BlockUpdateWhileInReview);

        container.registerDecorator(OpenForcePublishScopeOnPublishDecorator);
        container.registerDecorator(OpenForcePublishScopeOnRepublishDecorator);

        container.register(OverrideReviewOnForcedPublish);
        container.register(OverrideReviewOnForcedRepublish);

        container.register(RequireApprovedReviewOnPublish);
        container.register(RequireApprovedReviewOnRepublish);
        container.register(RequireApprovedReviewOnCreatePublished);
        container.register(RequireApprovedReviewOnRevisionCreatePublished);
        container.register(BlockMoveWhileInReview);
        container.register(BlockFolderChangeWhileInReview);
        container.register(SyncReviewFolderOnEntryMove);
        container.register(SyncReviewFolderOnEntryUpdate);

        container.register(BlockDeleteWhileInReview);
        container.register(BlockRevisionDeleteWhileInReview);
        container.register(BlockDeleteMultipleWhileInReview);
        container.register(DeleteReviewsOnEntryDelete);
        container.register(DeleteReviewsOnRevisionDelete);
        container.register(DeleteReviewsOnEntriesDeleteMultiple);

        container.registerDecorator(DeleteModelBoundToWorkflowDecorator);
        container.registerDecorator(FullyDeleteModelBoundToWorkflowDecorator);
        container.registerDecorator(DeleteModelTaskBoundToWorkflowDecorator);

        container.registerDecorator(RequireApprovedReviewOnSchedulePublishDecorator);
    }
});
