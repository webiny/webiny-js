import { createFeature } from "@webiny/feature/api";
import { RoutingStepAssignmentResolver } from "./StepAssignmentResolver/RoutingStepAssignmentResolver.js";
import { ReviewStepReacher } from "./ReviewStepReacher/ReviewStepReacher.js";
import { ReviewSaver } from "./ReviewSaver/ReviewSaver.js";
import { ReviewTargetEditorService } from "./ReviewTargetEditorService/ReviewTargetEditorService.js";
import { ReviewTargetUpdateGuard } from "./ReviewTargetUpdateGuard/ReviewTargetUpdateGuard.js";
import { ReviewTargetRemovalGuard } from "./ReviewTargetRemovalGuard/ReviewTargetRemovalGuard.js";
import { ForcedPublishReviewOverride } from "./ForcedPublishReviewOverride/ForcedPublishReviewOverride.js";
import { ReviewTargetFolderChangeGuard } from "./ReviewTargetFolderChangeGuard/ReviewTargetFolderChangeGuard.js";

export const ReviewLifecycleFeature = createFeature({
    name: "Workflows/ReviewLifecycle",
    register(container) {
        container.register(RoutingStepAssignmentResolver);
        container.register(ReviewStepReacher);
        container.register(ReviewSaver);
        container.register(ReviewTargetEditorService);
        container.register(ReviewTargetUpdateGuard);
        container.register(ReviewTargetFolderChangeGuard);
        container.register(ReviewTargetRemovalGuard);
        container.register(ForcedPublishReviewOverride);
    }
});
