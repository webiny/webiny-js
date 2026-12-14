import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { BlockingReviewDto } from "~/admin/review/gateway/dto.js";
import type { ReviewEnvelope } from "~/admin/review/gateway/dto.js";
import type { ReviewDto } from "~/admin/review/gateway/dto.js";
import type { ReviewListEnvelope } from "~/admin/review/gateway/dto.js";
import type { ReviewWithFlagsDto } from "~/admin/review/gateway/dto.js";
import type { StepCandidateDto } from "~/admin/review/gateway/dto.js";
import type { WorkflowDto } from "~/admin/review/gateway/dto.js";
import type { ReviewTarget } from "~/admin/review/domain/types.js";
import type { ReviewActiveOnTrashAction } from "~/shared/review/ReviewActiveOnTrashAction.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";
import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";

export interface ListStepCandidatesParams {
    workflowId: string;
    stepId: string;
    target: ReviewTarget;
}

export interface RequestReviewPick {
    stepId: string;
    userId: string;
}

export interface RequestReviewParams {
    target: ReviewTarget;
    picks: RequestReviewPick[];
}

export interface ReviewListWhere {
    modelId?: string;
    titleContains?: string;
    state?: ReviewListState;
}

export interface ListReviewsParams {
    scope: ReviewListScope;
    where: ReviewListWhere;
    sort: ReviewListSort;
    limit: number;
    after: string | null;
}

export interface CancelForDeleteParams {
    namespace: string;
    targetId: string;
    targetRevisionId: string | null;
    action: ReviewActiveOnTrashAction;
}

export interface ListBlockingReviewsParams {
    namespace: string;
    targetIds: string[];
}

/*
 * The review operations one app exposes over its own GraphQL documents (R202, R347). Every
 * envelope method resolves with the shared envelope, also when the server reports an error, and
 * rejects only on a transport failure (R204); `ReviewGateway` unwraps it once for every app. Each
 * app registers its class under the shared `ReviewAppGateway` token (`./abstractions.ts`).
 */
export interface IReviewAppGateway {
    // The app this gateway serves; the app-wide lists route by it.
    readonly app: WorkflowAppKind;
    // True for a namespace of this app (`cms.<modelId>`, `wb.page`); review-bound operations route by it.
    canHandle(namespace: string): boolean;
    listWorkflows(): Promise<ReviewEnvelope<WorkflowDto[]>>;
    getTargetReview(target: ReviewTarget): Promise<ReviewEnvelope<ReviewWithFlagsDto | null>>;
    listStepCandidates(
        params: ListStepCandidatesParams
    ): Promise<ReviewEnvelope<StepCandidateDto[]>>;
    listReviews(params: ListReviewsParams): Promise<ReviewListEnvelope>;
    requestReview(params: RequestReviewParams): Promise<ReviewEnvelope<ReviewDto>>;
    cancelForDelete(params: CancelForDeleteParams): Promise<ReviewEnvelope<ReviewDto[]>>;
    listBlockingReviews(
        params: ListBlockingReviewsParams
    ): Promise<ReviewEnvelope<BlockingReviewDto[]>>;
}
