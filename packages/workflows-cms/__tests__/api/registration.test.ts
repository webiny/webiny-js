import { describe, expect, it } from "vitest";
import type { Abstraction } from "@webiny/di";
import { createTestWcpLicense } from "@webiny/wcp/testing/createTestWcpLicense.js";
import { PROJECT_PACKAGE_FEATURE_NAME } from "@webiny/wcp/types.js";
import { StoreWorkflowUseCase } from "@webiny/workflows/api/features/workflow/StoreWorkflow/index.js";
import { ReviewTargetLoader } from "@webiny/workflows/api/features/review/ReviewTargetLoader/index.js";
import { ReviewTargetSync } from "@webiny/workflows/api/features/review/ReviewTargetSync/index.js";
import { ReviewTargetReadAccess } from "@webiny/workflows/api/features/review/ReviewTargetReadAccess/index.js";
import { ReviewTargetFolderChain } from "@webiny/workflows/api/features/review/ReviewTargetFolderChain/index.js";
import { ReviewTargetEditor } from "@webiny/workflows/api/features/review/ReviewTargetEditor/index.js";
import { ReviewTargetLink } from "@webiny/workflows/api/features/notifications/ReviewTargetLink/index.js";
import { ReviewListReadFilterProvider } from "@webiny/workflows/api/features/review/ReviewListReadFilterProvider/index.js";
import { CandidateFolderReadRules } from "@webiny/workflows/api/features/identity/CandidateFolderReadRules/index.js";
import { createContextHandler } from "./__handler/context.js";
import { CmsEntryReviewNamespace } from "@webiny/workflows/api/features/review/CmsEntryReviewNamespace/index.js";
import { StoreCmsEntryWorkflowUseCase } from "~/api/features/wrappers/StoreCmsEntryWorkflow/index.js";
import { DeleteCmsEntryWorkflowUseCase } from "~/api/features/wrappers/DeleteCmsEntryWorkflow/index.js";
import { ListCmsEntryWorkflowsUseCase } from "~/api/features/wrappers/ListCmsEntryWorkflows/index.js";
import { GetCmsEntryWorkflowUseCase } from "~/api/features/wrappers/GetCmsEntryWorkflow/index.js";
import { RequestCmsEntryReviewUseCase } from "~/api/features/wrappers/RequestCmsEntryReview/index.js";
import { GetCmsEntryReviewUseCase } from "~/api/features/wrappers/GetCmsEntryReview/index.js";
import { GetCmsEntryTargetReviewUseCase } from "~/api/features/wrappers/GetCmsEntryTargetReview/index.js";
import { GetCmsEntryReviewStepRunUseCase } from "~/api/features/wrappers/GetCmsEntryReviewStepRun/index.js";
import { ListCmsEntryReviewsUseCase } from "~/api/features/wrappers/ListCmsEntryReviews/index.js";
import { ListCmsEntryWorkflowModelsUseCase } from "~/api/features/wrappers/ListCmsEntryWorkflowModels/index.js";
import { StartCmsEntryReviewStepUseCase } from "~/api/features/wrappers/StartCmsEntryReviewStep/index.js";
import { TakeOverCmsEntryReviewStepUseCase } from "~/api/features/wrappers/TakeOverCmsEntryReviewStep/index.js";
import { ApproveCmsEntryReviewStepUseCase } from "~/api/features/wrappers/ApproveCmsEntryReviewStep/index.js";
import { RejectCmsEntryReviewStepUseCase } from "~/api/features/wrappers/RejectCmsEntryReviewStep/index.js";
import { CancelCmsEntryReviewUseCase } from "~/api/features/wrappers/CancelCmsEntryReview/index.js";
import { CancelCmsEntryReviewsForDeleteUseCase } from "~/api/features/wrappers/CancelCmsEntryReviewsForDelete/index.js";
import { ReassignCmsEntryReviewStepUseCase } from "~/api/features/wrappers/ReassignCmsEntryReviewStep/index.js";
import { RestartCmsEntryReviewStepUseCase } from "~/api/features/wrappers/RestartCmsEntryReviewStep/index.js";
import { ListCmsEntryStepCandidatesUseCase } from "~/api/features/wrappers/ListCmsEntryStepCandidates/index.js";
import { ListCmsEntryReviewStepCandidatesUseCase } from "~/api/features/wrappers/ListCmsEntryReviewStepCandidates/index.js";
import { InspectCmsEntryRoutingUseCase } from "~/api/features/wrappers/InspectCmsEntryRouting/index.js";
import { CmsEntryFolderExistsUseCase } from "~/api/features/wrappers/CmsEntryFolderExists/index.js";
import { ListCmsEntryBlockingReviewsUseCase } from "~/api/features/wrappers/ListCmsEntryBlockingReviews/index.js";
import { CmsEntryReviewGuardService } from "~/api/features/wrappers/CmsEntryReviewGuardService/index.js";
import { CmsEntryFolderExistsService } from "~/api/features/target/CmsEntryFolderExistsService/index.js";

const WRAPPERS: Abstraction<unknown>[] = [
    StoreCmsEntryWorkflowUseCase,
    DeleteCmsEntryWorkflowUseCase,
    ListCmsEntryWorkflowsUseCase,
    GetCmsEntryWorkflowUseCase,
    ListCmsEntryWorkflowModelsUseCase,
    RequestCmsEntryReviewUseCase,
    GetCmsEntryReviewUseCase,
    GetCmsEntryTargetReviewUseCase,
    GetCmsEntryReviewStepRunUseCase,
    ListCmsEntryReviewsUseCase,
    ListCmsEntryBlockingReviewsUseCase,
    StartCmsEntryReviewStepUseCase,
    TakeOverCmsEntryReviewStepUseCase,
    ApproveCmsEntryReviewStepUseCase,
    RejectCmsEntryReviewStepUseCase,
    CancelCmsEntryReviewUseCase,
    CancelCmsEntryReviewsForDeleteUseCase,
    ReassignCmsEntryReviewStepUseCase,
    RestartCmsEntryReviewStepUseCase,
    ListCmsEntryStepCandidatesUseCase,
    ListCmsEntryReviewStepCandidatesUseCase,
    InspectCmsEntryRoutingUseCase,
    CmsEntryFolderExistsUseCase,
    CmsEntryReviewGuardService,
    CmsEntryFolderExistsService
];

describe("CmsWorkflowsFeature registration", () => {
    it("registers the core workflows feature only once", async () => {
        const { context } = createContextHandler();
        const ctx = await context();

        expect(ctx.container.resolveAll(StoreWorkflowUseCase)).toHaveLength(1);
    });

    it("registers one cms adapter port of each kind and every wrapper once", async () => {
        const { context } = createContextHandler();
        const { container } = await context();

        expect(container.resolveAll(ReviewTargetLoader)).toHaveLength(1);
        expect(container.resolveAll(ReviewTargetSync)).toHaveLength(1);
        expect(container.resolveAll(ReviewTargetReadAccess)).toHaveLength(1);
        expect(container.resolveAll(ReviewTargetFolderChain)).toHaveLength(1);
        expect(container.resolveAll(ReviewTargetEditor)).toHaveLength(1);
        expect(container.resolveAll(ReviewTargetLink)).toHaveLength(1);
        expect(container.resolveAll(ReviewListReadFilterProvider)).toHaveLength(1);
        expect(container.resolveAll(CmsEntryReviewNamespace)).toHaveLength(1);
        expect(container.resolveAll(CandidateFolderReadRules)).toHaveLength(1);
        for (const abstraction of WRAPPERS) {
            expect(container.resolveAll(abstraction)).toHaveLength(1);
        }
    });

    it("registers no wrapper and no guard without the advancedPublishingWorkflow license", async () => {
        const license = createTestWcpLicense();
        license.package.features[PROJECT_PACKAGE_FEATURE_NAME.APW] = { enabled: false };
        const { context } = createContextHandler({ testProjectLicense: license });
        const { container } = await context();

        for (const abstraction of WRAPPERS) {
            expect(container.resolveAll(abstraction)).toHaveLength(0);
        }
        expect(container.resolveAll(ReviewTargetFolderChain)).toHaveLength(0);
        expect(container.resolveAll(ReviewTargetEditor)).toHaveLength(0);
        expect(container.resolveAll(ReviewTargetLink)).toHaveLength(0);
        expect(container.resolveAll(ReviewListReadFilterProvider)).toHaveLength(0);
    });
});
