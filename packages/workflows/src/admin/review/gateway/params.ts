import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { ReviewListSort } from "~/admin/review/domain/ReviewListSort.js";
import type { ReviewListState } from "~/admin/review/domain/ReviewListState.js";
import type { ReviewsAcrossAppsScope } from "~/admin/review/domain/ReviewsAcrossAppsScope.js";
import type { ApproveReviewParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { CancelReviewParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { GetStepRunParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ListReviewStepCandidatesParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ListReviewsParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ReassignReviewParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { RejectReviewParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ReviewStepRef } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { TakeOverReviewParams } from "~/admin/review/appGateway/IReviewAppGateway.js";

/*
 * The parameters of the routing gateway (R347): the app gateway's parameters plus the namespace (or
 * the app) that picks the app gateway. The repository and the use cases build on these.
 */
export interface GetReviewGatewayParams {
    namespace: string;
    reviewId: string;
}

export interface ListReviewStepCandidatesGatewayParams extends ListReviewStepCandidatesParams {
    namespace: string;
}

export interface GetStepRunGatewayParams extends GetStepRunParams {
    namespace: string;
}

export interface ListReviewsGatewayParams extends ListReviewsParams {
    app: WorkflowAppKind;
}

export interface ReviewsAcrossAppsWhere {
    titleContains?: string;
    state?: ReviewListState;
}

// The list across every app (D1): no app routes it, the shared workflows query answers it.
export interface ListReviewsAcrossAppsGatewayParams {
    scope: ReviewsAcrossAppsScope;
    where: ReviewsAcrossAppsWhere;
    sort: ReviewListSort;
    limit: number;
    after: string | null;
}

// Start and restart name only the step.
export interface ReviewStepGatewayParams extends ReviewStepRef {
    namespace: string;
}

export interface TakeOverReviewGatewayParams extends TakeOverReviewParams {
    namespace: string;
}

export interface ReassignReviewGatewayParams extends ReassignReviewParams {
    namespace: string;
}

export interface ApproveReviewGatewayParams extends ApproveReviewParams {
    namespace: string;
}

export interface RejectReviewGatewayParams extends RejectReviewParams {
    namespace: string;
}

export interface CancelReviewGatewayParams extends CancelReviewParams {
    namespace: string;
}
