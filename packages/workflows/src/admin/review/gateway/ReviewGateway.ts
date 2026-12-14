import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { requireEnvelopeData } from "~/admin/gateway/requireEnvelopeData.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import { ReviewAppGateway } from "~/admin/review/appGateway/abstractions.js";
import type { BlockingReviewDto } from "./dto.js";
import type { ReviewDto } from "./dto.js";
import type { ReviewEnvelope } from "./dto.js";
import type { ReviewListEnvelope } from "./dto.js";
import type { ReviewListResultDto } from "./dto.js";
import type { ReviewStepRunInfoDto } from "./dto.js";
import type { ReviewWithFlagsDto } from "./dto.js";
import type { StepCandidateDto } from "./dto.js";
import type { WorkflowDto } from "./dto.js";
import type { WorkflowsOperationResponse } from "~/admin/editor/gateway/dto.js";
import { APPROVE_REVIEW_STEP } from "./approveReviewStep.js";
import { CANCEL_REVIEW } from "./cancelReview.js";
import { GET_REVIEW } from "./getReview.js";
import { GET_REVIEW_STEP_RUN } from "./getReviewStepRun.js";
import { LIST_REVIEW_STEP_CANDIDATES } from "./listReviewStepCandidates.js";
import { LIST_REVIEWS_ACROSS_APPS } from "./listReviewsAcrossApps.js";
import { REASSIGN_REVIEW_STEP } from "./reassignReviewStep.js";
import { REJECT_REVIEW_STEP } from "./rejectReviewStep.js";
import { RESTART_REVIEW_STEP } from "./restartReviewStep.js";
import { START_REVIEW_STEP } from "./startReviewStep.js";
import { TAKE_OVER_REVIEW_STEP } from "./takeOverReviewStep.js";
import { ReviewGateway as GatewayAbstraction } from "./abstractions.js";
import type { ReviewTarget } from "~/admin/review/domain/types.js";
import type { CancelForDeleteParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ListBlockingReviewsParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ListStepCandidatesParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { RequestReviewParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ApproveReviewParams } from "./params.js";
import type { CancelReviewParams } from "./params.js";
import type { GetReviewParams } from "./params.js";
import type { GetStepRunParams } from "./params.js";
import type { ListReviewStepCandidatesParams } from "./params.js";
import type { ListReviewsAcrossAppsGatewayParams } from "./params.js";
import type { ListReviewsGatewayParams } from "./params.js";
import type { ReassignReviewParams } from "./params.js";
import type { RejectReviewParams } from "./params.js";
import type { ReviewStepRef } from "./params.js";
import type { TakeOverReviewParams } from "./params.js";

/*
 * Serves every review operation (R347). The namespace-keyed operations route to the first app
 * gateway whose `canHandle(namespace)` is true, an app-wide list to the first whose `app` matches.
 * The operations that take only a review id (get, step run, step candidates, start, take over,
 * reassign, restart, approve, reject, cancel) run on the shared workflows root of the main client,
 * as does the list across apps: the API resolves the review's app. The envelope is unwrapped here,
 * once for every app (R346). Whatever fails (an error envelope, a missing answer, the app gateway's
 * own failure, or a namespace or app nobody claims) is thrown as a `GatewayError`.
 * `getTargetReview` and `getStepRun` answer `null` as a value; the repository turns it into its
 * NotFound error. Registration order (R349): this singleton collects the app gateways when it is
 * first built. Nothing that renders in the plugin pass may resolve it, or a repository or use case
 * built on it; route elements, editors and widgets resolve it after every app has registered.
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

    async getReview(params: GetReviewParams): Promise<ReviewWithFlagsDto> {
        const { data } = await requireEnvelopeData(async () => {
            const response = await this.client.execute<
                WorkflowsOperationResponse<"getReview", ReviewEnvelope<ReviewWithFlagsDto>>
            >({
                query: GET_REVIEW,
                variables: { id: params.reviewId }
            });
            return response.workflows.getReview;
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
        params: ListReviewStepCandidatesParams
    ): Promise<StepCandidateDto[]> {
        const { data } = await requireEnvelopeData(async () => {
            const response = await this.client.execute<
                WorkflowsOperationResponse<
                    "listReviewStepCandidates",
                    ReviewEnvelope<StepCandidateDto[]>
                >
            >({
                query: LIST_REVIEW_STEP_CANDIDATES,
                variables: { reviewId: params.reviewId, stepId: params.stepId }
            });
            return response.workflows.listReviewStepCandidates;
        });
        return data;
    }

    async getStepRun(params: GetStepRunParams): Promise<ReviewStepRunInfoDto | null> {
        // `null` is an answer: the repository turns it into the NotFound error.
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<
                WorkflowsOperationResponse<
                    "getReviewStepRun",
                    ReviewEnvelope<ReviewStepRunInfoDto | null>
                >
            >({
                query: GET_REVIEW_STEP_RUN,
                variables: {
                    reviewId: params.reviewId,
                    stepId: params.stepId,
                    taskId: params.taskId
                }
            });
            return response.workflows.getReviewStepRun;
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

    async startStep(params: ReviewStepRef): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(async () => {
            const response = await this.client.execute<
                WorkflowsOperationResponse<"startReviewStep", ReviewEnvelope<ReviewDto>>
            >({
                query: START_REVIEW_STEP,
                variables: { reviewId: params.reviewId, stepId: params.stepId }
            });
            return response.workflows.startReviewStep;
        });
        return data;
    }

    async takeOverStep(params: TakeOverReviewParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(async () => {
            const response = await this.client.execute<
                WorkflowsOperationResponse<"takeOverReviewStep", ReviewEnvelope<ReviewDto>>
            >({
                query: TAKE_OVER_REVIEW_STEP,
                variables: {
                    reviewId: params.reviewId,
                    stepId: params.stepId,
                    notifyPreviousOwner: params.notifyPreviousOwner
                }
            });
            return response.workflows.takeOverReviewStep;
        });
        return data;
    }

    async reassignStep(params: ReassignReviewParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(async () => {
            const response = await this.client.execute<
                WorkflowsOperationResponse<"reassignReviewStep", ReviewEnvelope<ReviewDto>>
            >({
                query: REASSIGN_REVIEW_STEP,
                variables: {
                    reviewId: params.reviewId,
                    stepId: params.stepId,
                    userId: params.userId
                }
            });
            return response.workflows.reassignReviewStep;
        });
        return data;
    }

    async approveStep(params: ApproveReviewParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(async () => {
            const response = await this.client.execute<
                WorkflowsOperationResponse<"approveReviewStep", ReviewEnvelope<ReviewDto>>
            >({
                query: APPROVE_REVIEW_STEP,
                variables: {
                    reviewId: params.reviewId,
                    stepId: params.stepId,
                    comment: params.comment
                }
            });
            return response.workflows.approveReviewStep;
        });
        return data;
    }

    async rejectStep(params: RejectReviewParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(async () => {
            const response = await this.client.execute<
                WorkflowsOperationResponse<"rejectReviewStep", ReviewEnvelope<ReviewDto>>
            >({
                query: REJECT_REVIEW_STEP,
                variables: {
                    reviewId: params.reviewId,
                    stepId: params.stepId,
                    comment: params.comment
                }
            });
            return response.workflows.rejectReviewStep;
        });
        return data;
    }

    async cancelReview(params: CancelReviewParams): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(async () => {
            const response = await this.client.execute<
                WorkflowsOperationResponse<"cancelReview", ReviewEnvelope<ReviewDto>>
            >({
                query: CANCEL_REVIEW,
                variables: { reviewId: params.reviewId }
            });
            return response.workflows.cancelReview;
        });
        return data;
    }

    async restartStep(params: ReviewStepRef): Promise<ReviewDto> {
        const { data } = await requireEnvelopeData(async () => {
            const response = await this.client.execute<
                WorkflowsOperationResponse<"restartReviewStep", ReviewEnvelope<ReviewDto>>
            >({
                query: RESTART_REVIEW_STEP,
                variables: { reviewId: params.reviewId, stepId: params.stepId }
            });
            return response.workflows.restartReviewStep;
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
