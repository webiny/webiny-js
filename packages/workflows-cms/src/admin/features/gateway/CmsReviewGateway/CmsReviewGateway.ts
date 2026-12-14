import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import type { ReviewTarget } from "@webiny/workflows/admin/review/domain/types.js";
import type { ReviewDto } from "@webiny/workflows/admin/review/gateway/dto.js";
import type { ReviewEnvelope } from "@webiny/workflows/admin/review/gateway/dto.js";
import type { ReviewListEnvelope } from "@webiny/workflows/admin/review/gateway/dto.js";
import type { ReviewWithFlagsDto } from "@webiny/workflows/admin/review/gateway/dto.js";
import type { StepCandidateDto } from "@webiny/workflows/admin/review/gateway/dto.js";
import type { WorkflowDto } from "@webiny/workflows/admin/review/gateway/dto.js";
import type { CancelForDeleteParams } from "@webiny/workflows/admin/review/appGateway/IReviewAppGateway.js";
import type { ListReviewsParams } from "@webiny/workflows/admin/review/appGateway/IReviewAppGateway.js";
import type { ListStepCandidatesParams } from "@webiny/workflows/admin/review/appGateway/IReviewAppGateway.js";
import type { RequestReviewParams } from "@webiny/workflows/admin/review/appGateway/IReviewAppGateway.js";
import type { WorkflowAppKind } from "@webiny/workflows/admin/domain/WorkflowAppKind.js";
import { CmsNamespace } from "~/shared/CmsNamespace.js";
import { ReviewAppGateway as GatewayAbstraction } from "@webiny/workflows/admin/review/appGateway/abstractions.js";
import type { CmsOperationResponse } from "../graphql/CmsOperationResponse.js";
import type { BlockingReviewDto } from "@webiny/workflows/admin/review/gateway/dto.js";
import type { ListBlockingReviewsParams } from "@webiny/workflows/admin/review/appGateway/IReviewAppGateway.js";
import { CANCEL_CMS_ENTRY_REVIEWS_FOR_DELETE } from "../graphql/cancelCmsEntryReviewsForDelete.js";
import { GET_CMS_ENTRY_TARGET_REVIEW } from "../graphql/getCmsEntryTargetReview.js";
import { LIST_CMS_ENTRY_REVIEWS } from "../graphql/listCmsEntryReviews.js";
import { LIST_CMS_ENTRY_STEP_CANDIDATES } from "../graphql/listCmsEntryStepCandidates.js";
import { LIST_CMS_ENTRY_WORKFLOWS } from "../graphql/listCmsEntryWorkflows.js";
import { REQUEST_CMS_ENTRY_REVIEW } from "../graphql/requestCmsEntryReview.js";
import { LIST_CMS_ENTRY_BLOCKING_REVIEWS } from "../graphql/listCmsEntryBlockingReviews.js";

class CmsReviewGatewayImpl implements GatewayAbstraction.Interface {
    public readonly app: WorkflowAppKind = "cms";

    constructor(private client: MainGraphQLClient.Interface) {}

    // Every `cms.<modelId>` namespace (R347).
    canHandle(namespace: string): boolean {
        return CmsNamespace.parse(namespace) !== null;
    }

    async listWorkflows(): Promise<ReviewEnvelope<WorkflowDto[]>> {
        const response = await this.client.execute<
            CmsOperationResponse<"listCmsEntryWorkflows", ReviewEnvelope<WorkflowDto[]>>
        >({
            query: LIST_CMS_ENTRY_WORKFLOWS
        });

        return response.cms.listCmsEntryWorkflows;
    }

    async getTargetReview(
        target: ReviewTarget
    ): Promise<ReviewEnvelope<ReviewWithFlagsDto | null>> {
        const namespace = CmsNamespace.parse(target.namespace);
        if (!namespace) {
            throw new Error(`Invalid app name: "${target.namespace}".`);
        }
        const modelId = namespace.modelId;

        const response = await this.client.execute<
            CmsOperationResponse<
                "getCmsEntryTargetReview",
                ReviewEnvelope<ReviewWithFlagsDto | null>
            >
        >({
            query: GET_CMS_ENTRY_TARGET_REVIEW,
            variables: { modelId, revisionId: target.targetRevisionId }
        });

        return response.cms.getCmsEntryTargetReview;
    }

    async listStepCandidates(
        params: ListStepCandidatesParams
    ): Promise<ReviewEnvelope<StepCandidateDto[]>> {
        const namespace = CmsNamespace.parse(params.target.namespace);
        if (!namespace) {
            throw new Error(`Invalid app name: "${params.target.namespace}".`);
        }
        const modelId = namespace.modelId;

        const response = await this.client.execute<
            CmsOperationResponse<"listCmsEntryStepCandidates", ReviewEnvelope<StepCandidateDto[]>>
        >({
            query: LIST_CMS_ENTRY_STEP_CANDIDATES,
            variables: {
                workflowId: params.workflowId,
                stepId: params.stepId,
                modelId,
                revisionId: params.target.targetRevisionId
            }
        });

        return response.cms.listCmsEntryStepCandidates;
    }

    async listReviews(params: ListReviewsParams): Promise<ReviewListEnvelope> {
        const response = await this.client.execute<
            CmsOperationResponse<"listCmsEntryReviews", ReviewListEnvelope>
        >({
            query: LIST_CMS_ENTRY_REVIEWS,
            variables: {
                scope: params.scope,
                where: params.where,
                sort: params.sort,
                limit: params.limit,
                after: params.after
            }
        });

        return response.cms.listCmsEntryReviews;
    }

    async requestReview(params: RequestReviewParams): Promise<ReviewEnvelope<ReviewDto>> {
        const namespace = CmsNamespace.parse(params.target.namespace);
        if (!namespace) {
            throw new Error(`Invalid app name: "${params.target.namespace}".`);
        }
        const modelId = namespace.modelId;

        const response = await this.client.execute<
            CmsOperationResponse<"requestCmsEntryReview", ReviewEnvelope<ReviewDto>>
        >({
            query: REQUEST_CMS_ENTRY_REVIEW,
            variables: {
                modelId,
                revisionId: params.target.targetRevisionId,
                picks: params.picks
            }
        });

        return response.cms.requestCmsEntryReview;
    }

    async listBlockingReviews(
        params: ListBlockingReviewsParams
    ): Promise<ReviewEnvelope<BlockingReviewDto[]>> {
        const namespace = CmsNamespace.parse(params.namespace);
        if (!namespace) {
            throw new Error(`Invalid app name: "${params.namespace}".`);
        }
        const modelId = namespace.modelId;

        const response = await this.client.execute<
            CmsOperationResponse<"listCmsEntryBlockingReviews", ReviewEnvelope<BlockingReviewDto[]>>
        >({
            query: LIST_CMS_ENTRY_BLOCKING_REVIEWS,
            variables: { modelId, entryIds: params.targetIds }
        });

        return response.cms.listCmsEntryBlockingReviews;
    }

    async cancelForDelete(params: CancelForDeleteParams): Promise<ReviewEnvelope<ReviewDto[]>> {
        const namespace = CmsNamespace.parse(params.namespace);
        if (!namespace) {
            throw new Error(`Invalid app name: "${params.namespace}".`);
        }
        const modelId = namespace.modelId;

        const response = await this.client.execute<
            CmsOperationResponse<"cancelCmsEntryReviewsForDelete", ReviewEnvelope<ReviewDto[]>>
        >({
            query: CANCEL_CMS_ENTRY_REVIEWS_FOR_DELETE,
            variables: {
                modelId,
                entryId: params.targetId,
                revisionId: params.targetRevisionId,
                action: params.action
            }
        });

        return response.cms.cancelCmsEntryReviewsForDelete;
    }
}

export const CmsReviewGateway = GatewayAbstraction.createImplementation({
    implementation: CmsReviewGatewayImpl,
    dependencies: [MainGraphQLClient]
});
