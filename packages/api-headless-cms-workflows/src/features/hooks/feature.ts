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
import { ApprovedReviewPublishRule } from "~/features/publishRule/ApprovedReviewPublishRule/ApprovedReviewPublishRule.js";
import { ForcePublishMarkers } from "~/features/publishRule/ForcePublishMarkers/ForcePublishMarkers.js";
import { ScheduledPublishRun } from "~/features/publishRule/ScheduledPublishRun/ScheduledPublishRun.js";
import { OpenForcePublishScopeOnPublishDecorator } from "~/features/publishRule/OpenForcePublishScopeOnPublishDecorator.js";
import { OpenForcePublishScopeOnRepublishDecorator } from "~/features/publishRule/OpenForcePublishScopeOnRepublishDecorator.js";
import { RequireApprovedReviewOnSchedulePublishDecorator } from "~/features/scheduler/RequireApprovedReviewOnSchedulePublishDecorator.js";
import { DisableForcePublishOnScheduledRunDecorator } from "~/features/scheduler/DisableForcePublishOnScheduledRunDecorator.js";

/**
 * Workflow handlers on CMS events (spec 9.2). The single handlers cover every CMS model with a
 * review namespace (R51); the `cms.*` adapter rules act on public CMS models only (R52).
 */
export const CmsHooksFeature = createFeature({
    name: "CmsWorkflows/Hooks",
    register(container) {
        // Single handlers for every CMS model with a review namespace (R51); Website Builder pages
        // publish no CMS entry events and have their own handlers.
        container.register(NullReviewStateOnRevisionCreate);
        container.register(BlockUpdateWhileInReview);

        // The publish rule, shared by the publish hooks and the scheduler guards (also the Website
        // Builder ones).
        container.register(ApprovedReviewPublishRule);
        // Force publish call-chain state: one instance per request container, so the rule, the
        // scope decorators and the after-publish handlers share it.
        container.register(ForcePublishMarkers).inSingletonScope();
        container.register(ScheduledPublishRun).inSingletonScope();
        // The marker scope spans the whole publish, so the after-publish handlers see the marker
        // the rule writes in the before-publish handler.
        container.registerDecorator(OpenForcePublishScopeOnPublishDecorator);
        container.registerDecorator(OpenForcePublishScopeOnRepublishDecorator);

        // After a forced publish the review is marked overridden (the marker comes from the rule).
        container.register(OverrideReviewOnForcedPublish);
        container.register(OverrideReviewOnForcedRepublish);

        // `cms.*` adapter rules (public CMS models only, R52)
        container.register(RequireApprovedReviewOnPublish);
        container.register(RequireApprovedReviewOnRepublish);
        container.register(RequireApprovedReviewOnCreatePublished);
        container.register(RequireApprovedReviewOnRevisionCreatePublished);
        container.register(BlockMoveWhileInReview);
        container.register(BlockFolderChangeWhileInReview);
        // After a move or a folder-changing update, the reviews follow the entry's folder.
        container.register(SyncReviewFolderOnEntryMove);
        container.register(SyncReviewFolderOnEntryUpdate);

        // Trash and delete (D134, R73) and review cleanup after a permanent delete (R56, R81)
        container.register(BlockDeleteWhileInReview);
        container.register(BlockRevisionDeleteWhileInReview);
        container.register(BlockDeleteMultipleWhileInReview);
        container.register(DeleteReviewsOnEntryDelete);
        container.register(DeleteReviewsOnRevisionDelete);
        container.register(DeleteReviewsOnEntriesDeleteMultiple);

        // Model delete blocks (D64, D134 point 4); the use-case decorator runs before the CMS's
        // own DeleteModel decorators, the operations decorator before the task is triggered, and
        // the task handler decorator on every run, also one started through `triggerTask`.
        container.registerDecorator(DeleteModelBoundToWorkflowDecorator);
        container.registerDecorator(FullyDeleteModelBoundToWorkflowDecorator);
        container.registerDecorator(DeleteModelTaskBoundToWorkflowDecorator);

        // Scheduling a publish needs what publishing needs; without the scheduler nothing is
        // decorated.
        container.registerDecorator(RequireApprovedReviewOnSchedulePublishDecorator);
        // A scheduled run never gets the force publish override (decision 7).
        container.registerDecorator(DisableForcePublishOnScheduledRunDecorator);
    }
});
