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

/**
 * The Headless CMS wrapper use cases (D132, D133, R45): identity, `workflows` permission and target
 * access, then the internal api-workflows use case. `CmsWorkflowsSchemaFactory` puts them on the
 * `cms` root of `/graphql` (D136, R88).
 */
export const CmsWrappersFeature = createFeature({
    name: "CmsWorkflows/Wrappers",
    register(container) {
        // Workflows
        StoreCmsEntryWorkflowFeature.register(container);
        DeleteCmsEntryWorkflowFeature.register(container);
        ListCmsEntryWorkflowsFeature.register(container);
        GetCmsEntryWorkflowFeature.register(container);
        ListCmsEntryWorkflowModelsFeature.register(container);

        // Reviews
        RequestCmsEntryReviewFeature.register(container);
        GetCmsEntryTargetReviewFeature.register(container);
        ListCmsEntryReviewsFeature.register(container);
        ListCmsEntryBlockingReviewsFeature.register(container);

        // Routing: candidates for the request and reassign dialogs, the editor's
        // inspector and folder existence (R120, R121, R125)
        ListCmsEntryStepCandidatesFeature.register(container);
        InspectCmsEntryRoutingFeature.register(container);
        CmsEntryFolderExistsFeature.register(container);

        // Confirm path for trash and delete with a review in progress (D134)
        CancelCmsEntryReviewsForDeleteFeature.register(container);
    }
});
