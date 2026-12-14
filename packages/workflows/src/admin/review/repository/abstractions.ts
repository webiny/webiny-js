import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { ReviewStepRunGoneError } from "~/admin/domain/review/errors.js";
import type { TargetReviewNotFoundError } from "~/admin/domain/review/errors.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { ReviewListPage } from "~/admin/review/domain/ReviewListPage.js";
import type { Review } from "~/admin/review/domain/types.js";
import type { ReviewStepRunInfo } from "~/admin/review/domain/types.js";
import type { ReviewTarget } from "~/admin/review/domain/types.js";
import type { ReviewWithFlags } from "~/admin/review/domain/types.js";
import type { ReviewWorkflow } from "~/admin/review/domain/types.js";
import type { StepCandidate } from "~/admin/review/domain/types.js";
import type { CancelForDeleteParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ListBlockingReviewsParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ListStepCandidatesParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { RequestReviewParams } from "~/admin/review/appGateway/IReviewAppGateway.js";
import type { ApproveReviewParams } from "~/admin/review/gateway/params.js";
import type { CancelReviewParams } from "~/admin/review/gateway/params.js";
import type { GetReviewParams } from "~/admin/review/gateway/params.js";
import type { GetStepRunParams } from "~/admin/review/gateway/params.js";
import type { ListReviewStepCandidatesParams } from "~/admin/review/gateway/params.js";
import type { ListReviewsAcrossAppsGatewayParams } from "~/admin/review/gateway/params.js";
import type { ListReviewsGatewayParams } from "~/admin/review/gateway/params.js";
import type { ReassignReviewParams } from "~/admin/review/gateway/params.js";
import type { RejectReviewParams } from "~/admin/review/gateway/params.js";
import type { ReviewStepRef } from "~/admin/review/gateway/params.js";
import type { TakeOverReviewParams } from "~/admin/review/gateway/params.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";

export interface IReviewRepositoryErrors {
    targetReviewNotFound: TargetReviewNotFoundError;
    stepRunGone: ReviewStepRunGoneError;
    domain: DomainError;
}

/*
 * What one repository method answers: its value, or the gateway's error unchanged. A lookup adds
 * the NotFound error it raises itself (`TExtra`).
 */
type RepositoryReturn<T, TExtra = never> = Promise<Result<T, DomainError | TExtra>>;

/*
 * The review data of every app (R343, R350): domain values over `ReviewGateway`, and the workflow
 * list cached per app. Every async method returns a `Result`: a failure of the gateway is the
 * failed `Result`, the gateway's error wrapped in a `DomainError` (the API's code and data are kept). A revision with
 * no review fails with `TargetReviewNotFoundError`, a step run whose task record is gone with
 * `ReviewStepRunGoneError`.
 */
export interface IReviewRepository {
    // The workflow list of the namespace's app, read once and cached until it is invalidated.
    listWorkflows(namespace: string): RepositoryReturn<ReviewWorkflow[]>;
    // Drops the app's cached list, also a load in flight; callers already awaiting keep their result.
    invalidateWorkflows(app: WorkflowAppKind): void;
    getTargetReview(
        params: ReviewTarget
    ): RepositoryReturn<ReviewWithFlags, TargetReviewNotFoundError>;
    getReview(params: GetReviewParams): RepositoryReturn<ReviewWithFlags>;
    listStepCandidates(params: ListStepCandidatesParams): RepositoryReturn<StepCandidate[]>;
    listReviewStepCandidates(
        params: ListReviewStepCandidatesParams
    ): RepositoryReturn<StepCandidate[]>;
    getStepRun(
        params: GetStepRunParams
    ): RepositoryReturn<ReviewStepRunInfo, ReviewStepRunGoneError>;
    listReviews(params: ListReviewsGatewayParams): RepositoryReturn<ReviewListPage>;
    // One page of the reviews of every app (D1); a missing meta reads as no more items.
    listReviewsAcrossApps(
        params: ListReviewsAcrossAppsGatewayParams
    ): RepositoryReturn<ReviewListPage>;
    requestReview(params: RequestReviewParams): RepositoryReturn<Review>;
    startStep(params: ReviewStepRef): RepositoryReturn<Review>;
    takeOverStep(params: TakeOverReviewParams): RepositoryReturn<Review>;
    reassignStep(params: ReassignReviewParams): RepositoryReturn<Review>;
    approveStep(params: ApproveReviewParams): RepositoryReturn<Review>;
    rejectStep(params: RejectReviewParams): RepositoryReturn<Review>;
    cancelReview(params: CancelReviewParams): RepositoryReturn<Review>;
    restartStep(params: ReviewStepRef): RepositoryReturn<Review>;
    cancelForDelete(params: CancelForDeleteParams): RepositoryReturn<Review[]>;
    listBlockingReviews(
        params: ListBlockingReviewsParams
    ): RepositoryReturn<WorkflowBlockingReview[]>;
}

export const ReviewRepository = createAbstraction<IReviewRepository>("Workflows/ReviewRepository");

export namespace ReviewRepository {
    export type Interface = IReviewRepository;
    export type Errors = IReviewRepositoryErrors;
    export type Return<T, TExtra = never> = RepositoryReturn<T, TExtra>;
}
