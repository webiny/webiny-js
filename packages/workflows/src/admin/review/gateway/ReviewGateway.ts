import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { requireEnvelopeData } from "~/admin/gateway/requireEnvelopeData.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import { ReviewAppGateway } from "~/admin/review/appGateway/abstractions.js";
import type { BlockingReviewDto } from "./dto.js";
import type { ReviewDto } from "./dto.js";
import type { ReviewListEnvelope } from "./dto.js";
import type { ReviewListResultDto } from "./dto.js";
import type { ReviewStepRunInfoDto } from "./dto.js";
import type { ReviewWithFlagsDto } from "./dto.js";
import type { StepCandidateDto } from "./dto.js";
import type { WorkflowDto } from "./dto.js";
import type { WorkflowsOperationResponse } from "~/admin/editor/gateway/dto.js";
import { LIST_REVIEWS_ACROSS_APPS } from "./listReviewsAcrossApps.js";
import { ReviewGateway as GatewayAbstraction } from "./abstractions.js";
import type { ReviewTarget } from "~/admin/review/domain/types.js";
import type { CancelForDeleteParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ListBlockingReviewsParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ListStepCandidatesParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { RequestReviewParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ApproveReviewGatewayParams } from "./params.js";
import type { CancelReviewGatewayParams } from "./params.js";
import type { GetReviewGatewayParams } from "./params.js";
import type { GetStepRunGatewayParams } from "./params.js";
import type { ListReviewStepCandidatesGatewayParams } from "./params.js";
import type { ListReviewsAcrossAppsGatewayParams } from "./params.js";
import type { ListReviewsGatewayParams } from "./params.js";
import type { ReassignReviewGatewayParams } from "./params.js";
import type { RejectReviewGatewayParams } from "./params.js";
import type { ReviewStepGatewayParams } from "./params.js";
import type { TakeOverReviewGatewayParams } from "./params.js";

/*
 * Routes every review operation to the app gateway that serves it (R347): a review-bound operation
 * to the first gateway whose `canHandle(namespace)` is true, an app-wide list to the first whose
 * `app` matches. The app gateway gets the parameter object it always took, so no GraphQL variable
 * changes. The envelope is unwrapped here, once for every app (R346). Whatever fails (an error
 * envelope, a missing answer, the app gateway's own failure, or a namespace or app nobody claims)
 * is thrown as a `GatewayError`. `getTargetReview` and `getStepRun` answer `null` as a value; the
 * repository turns it into its NotFound error. Registration order (R349): this singleton collects
 * the app gateways when it is first built. Nothing that renders in the plugin pass may resolve it,
 * or a repository or use case built on it; route elements, editors and widgets resolve it after
 * every app has registered. The list across apps is the one operation no app gateway serves: it
 * runs the shared workflows query on the main client.
 */
class ReviewGatewayImpl implements GatewayAbstraction.Interface {
    constructor(
        private appGateways: ReviewAppGateway.Interface[],
        private client: MainGraphQLClient.Interface
    ) {}

    getApp(namespace: string): WorkflowAppKind {
        const appGateway = this.forNamespace(namespace);
        return appGateway.app;
    }

    async listWorkflows(app: WorkflowAppKind): Promise<WorkflowDto[]> {
        const { data } = await requireEnvelopeData(() => {
            return this.forApp(app).listWorkflows();
        });
        return data;
    }

    async getTargetReview(params: ReviewTarget): Promise<ReviewWithFlagsDto | null> {
        // `null` is an answer: the repository turns it into the NotFound error.
        const { data } = await unwrapGraphQLResponse(() => {
            return this.forNamespace(params.namespace).getTargetReview(params);
        });
        return data;
    }

    async getReview(params: GetReviewGatewayParams): Promise<ReviewWithFlagsDto> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.namespace).getReview(params.reviewId);
        });
        return data;
    }

    async listStepCandidates(params: ListStepCandidatesParams): Promise<StepCandidateDto[]> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.target.namespace).listStepCandidates(params);
        });
        return data;
    }

    async listReviewStepCandidates(
        params: ListReviewStepCandidatesGatewayParams
    ): Promise<StepCandidateDto[]> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.namespace).listReviewStepCandidates({
                reviewId: params.reviewId,
                stepId: params.stepId
            });
        });
        return data;
    }

    async getStepRun(params: GetStepRunGatewayParams): Promise<ReviewStepRunInfoDto | null> {
        // `null` is an answer: the repository turns it into the NotFound error.
        const { data } = await unwrapGraphQLResponse(() => {
            return this.forNamespace(params.namespace).getStepRun({
                reviewId: params.reviewId,
                stepId: params.stepId,
                taskId: params.taskId
            });
        });
        return data;
    }

    async listReviews(params: ListReviewsGatewayParams): Promise<ReviewListResultDto> {
        const { data, meta } = await requireEnvelopeData(() => {
            return this.forApp(params.app).listReviews({
                scope: params.scope,
                where: params.where,
                sort: params.sort,
                limit: params.limit,
                after: params.after
            });
        });
        return { data, meta: meta ?? null };
    }

    async listReviewsAcrossApps(
        params: ListReviewsAcrossAppsGatewayParams
    ): Promise<ReviewListResultDto> {
        const { data, meta } = await requireEnvelopeData(async () => {
            const response = await this.client.execute<
                WorkflowsOperationResponse<"listReviewsAcrossApps", ReviewListEnvelope>
            >({
                query: LIST_REVIEWS_ACROSS_APPS,
                variables: {
                    scope: params.scope,
                    where: params.where,
                    sort: params.sort,
                    limit: params.limit,
                    after: params.after
                }
            });
            return response.workflows.listReviewsAcrossApps;
        });
        return { data, meta: meta ?? null };
    }

    async requestReview(params: RequestReviewParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.target.namespace).requestReview(params);
        });
        return data;
    }

    async startStep(params: ReviewStepGatewayParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.namespace).startStep({
                reviewId: params.reviewId,
                stepId: params.stepId
            });
        });
        return data;
    }

    async takeOverStep(params: TakeOverReviewGatewayParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.namespace).takeOverStep({
                reviewId: params.reviewId,
                stepId: params.stepId,
                notifyPreviousOwner: params.notifyPreviousOwner
            });
        });
        return data;
    }

    async reassignStep(params: ReassignReviewGatewayParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.namespace).reassignStep({
                reviewId: params.reviewId,
                stepId: params.stepId,
                userId: params.userId
            });
        });
        return data;
    }

    async approveStep(params: ApproveReviewGatewayParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.namespace).approveStep({
                reviewId: params.reviewId,
                stepId: params.stepId,
                comment: params.comment
            });
        });
        return data;
    }

    async rejectStep(params: RejectReviewGatewayParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.namespace).rejectStep({
                reviewId: params.reviewId,
                stepId: params.stepId,
                comment: params.comment
            });
        });
        return data;
    }

    async cancelReview(params: CancelReviewGatewayParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.namespace).cancelReview({ reviewId: params.reviewId });
        });
        return data;
    }

    async restartStep(params: ReviewStepGatewayParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.namespace).restartStep({
                reviewId: params.reviewId,
                stepId: params.stepId
            });
        });
        return data;
    }

    async cancelForDelete(params: CancelForDeleteParams): Promise<ReviewDto[]> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.namespace).cancelForDelete(params);
        });
        return data;
    }

    async listBlockingReviews(params: ListBlockingReviewsParams): Promise<BlockingReviewDto[]> {
        const { data } = await requireEnvelopeData(() => {
            return this.forNamespace(params.namespace).listBlockingReviews(params);
        });
        return data;
    }

    private forNamespace(namespace: string): ReviewAppGateway.Interface {
        const appGateway = this.appGateways.find(item => item.canHandle(namespace));
        if (!appGateway) {
            throw new GatewayError({
                message: `No workflows app handles the namespace "${namespace}".`
            });
        }
        return appGateway;
    }

    private forApp(app: WorkflowAppKind): ReviewAppGateway.Interface {
        const appGateway = this.appGateways.find(item => item.app === app);
        if (!appGateway) {
            throw new GatewayError({ message: `No workflows app is registered for "${app}".` });
        }
        return appGateway;
    }
}

export const ReviewGateway = GatewayAbstraction.createImplementation({
    implementation: ReviewGatewayImpl,
    dependencies: [[ReviewAppGateway, { multiple: true }], MainGraphQLClient]
});
