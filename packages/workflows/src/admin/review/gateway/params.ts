import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { ReviewsAcrossAppsScope } from "~/admin/review/domain/ReviewsAcrossAppsScope.js";
import type { ListReviewsParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";

/*
 * The parameters of the review gateway (R347): the review-bound operations take only the review id,
 * the namespace-keyed ones are routed to an app gateway by their namespace or app.
 */
export interface ReviewStepRef {
    reviewId: string;
    stepId: string;
}

export interface GetReviewParams {
    reviewId: string;
}

export interface ListReviewStepCandidatesParams {
    reviewId: string;
    stepId: string;
}

export interface GetStepRunParams {
    reviewId: string;
    stepId: string;
    taskId: string;
}

export interface TakeOverReviewParams extends ReviewStepRef {
    notifyPreviousOwner: boolean;
}

export interface ReassignReviewParams extends ReviewStepRef {
    userId: string;
}

export interface ApproveReviewParams extends ReviewStepRef {
    comment: string | null;
}

export interface RejectReviewParams extends ReviewStepRef {
    comment: string;
}

export interface CancelReviewParams {
    reviewId: string;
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
