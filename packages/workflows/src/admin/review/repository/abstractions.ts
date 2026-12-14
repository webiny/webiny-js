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
import type { ApproveReviewGatewayParams } from "~/admin/review/gateway/params.js";
import type { CancelReviewGatewayParams } from "~/admin/review/gateway/params.js";
import type { GetReviewGatewayParams } from "~/admin/review/gateway/params.js";
import type { GetStepRunGatewayParams } from "~/admin/review/gateway/params.js";
import type { ListReviewStepCandidatesGatewayParams } from "~/admin/review/gateway/params.js";
import type { ListReviewsAcrossAppsGatewayParams } from "~/admin/review/gateway/params.js";
import type { ListReviewsGatewayParams } from "~/admin/review/gateway/params.js";
import type { ReassignReviewGatewayParams } from "~/admin/review/gateway/params.js";
import type { RejectReviewGatewayParams } from "~/admin/review/gateway/params.js";
import type { ReviewStepGatewayParams } from "~/admin/review/gateway/params.js";
import type { TakeOverReviewGatewayParams } from "~/admin/review/gateway/params.js";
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
    getReview(params: GetReviewGatewayParams): RepositoryReturn<ReviewWithFlags>;
    listStepCandidates(params: ListStepCandidatesParams): RepositoryReturn<StepCandidate[]>;
    listReviewStepCandidates(
        params: ListReviewStepCandidatesGatewayParams
    ): RepositoryReturn<StepCandidate[]>;
    getStepRun(
        params: GetStepRunGatewayParams
    ): RepositoryReturn<ReviewStepRunInfo, ReviewStepRunGoneError>;
    listReviews(params: ListReviewsGatewayParams): RepositoryReturn<ReviewListPage>;
    // One page of the reviews of every app (D1); a missing meta reads as no more items.
    listReviewsAcrossApps(
        params: ListReviewsAcrossAppsGatewayParams
    ): RepositoryReturn<ReviewListPage>;
    requestReview(params: RequestReviewParams): RepositoryReturn<Review>;
    startStep(params: ReviewStepGatewayParams): RepositoryReturn<Review>;
    takeOverStep(params: TakeOverReviewGatewayParams): RepositoryReturn<Review>;
    reassignStep(params: ReassignReviewGatewayParams): RepositoryReturn<Review>;
    approveStep(params: ApproveReviewGatewayParams): RepositoryReturn<Review>;
    rejectStep(params: RejectReviewGatewayParams): RepositoryReturn<Review>;
    cancelReview(params: CancelReviewGatewayParams): RepositoryReturn<Review>;
    restartStep(params: ReviewStepGatewayParams): RepositoryReturn<Review>;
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
