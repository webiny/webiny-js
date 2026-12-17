import { createFeature } from "@webiny/feature/api";
import { StoreCmsEntryWorkflowFeature } from "./StoreCmsEntryWorkflow/feature.js";
import { DeleteCmsEntryWorkflowFeature } from "./DeleteCmsEntryWorkflow/feature.js";
import { ListCmsEntryWorkflowsFeature } from "./ListCmsEntryWorkflows/feature.js";
import { GetCmsEntryWorkflowFeature } from "./GetCmsEntryWorkflow/feature.js";
import { ListCmsEntryWorkflowModelsFeature } from "./ListCmsEntryWorkflowModels/feature.js";
import { RequestCmsEntryReviewFeature } from "./RequestCmsEntryReview/feature.js";
import { GetCmsEntryTargetReviewFeature } from "./GetCmsEntryTargetReview/feature.js";
import { ListCmsEntryReviewsFeature } from "./ListCmsEntryReviews/feature.js";
import { ListCmsEntryBlockingReviewsFeature } from "./ListCmsEntryBlockingReviews/feature.js";
import { CancelCmsEntryReviewsForDeleteFeature } from "./CancelCmsEntryReviewsForDelete/feature.js";
import { ListCmsEntryStepCandidatesFeature } from "./ListCmsEntryStepCandidates/feature.js";
import { InspectCmsEntryRoutingFeature } from "./InspectCmsEntryRouting/feature.js";
import { CmsEntryFolderExistsFeature } from "./CmsEntryFolderExists/feature.js";

export const CmsWrappersFeature = createFeature({
    name: "CmsWorkflows/Wrappers",
    register(container) {
        StoreCmsEntryWorkflowFeature.register(container);
        DeleteCmsEntryWorkflowFeature.register(container);
        ListCmsEntryWorkflowsFeature.register(container);
        GetCmsEntryWorkflowFeature.register(container);
        ListCmsEntryWorkflowModelsFeature.register(container);

        RequestCmsEntryReviewFeature.register(container);
        GetCmsEntryTargetReviewFeature.register(container);
        ListCmsEntryReviewsFeature.register(container);
        ListCmsEntryBlockingReviewsFeature.register(container);

        ListCmsEntryStepCandidatesFeature.register(container);
        InspectCmsEntryRoutingFeature.register(container);
        CmsEntryFolderExistsFeature.register(container);

        CancelCmsEntryReviewsForDeleteFeature.register(container);
    }
});
