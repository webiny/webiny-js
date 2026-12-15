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

type RepositoryReturn<T, TExtra = never> = Promise<Result<T, DomainError | TExtra>>;

export interface IReviewRepository {
    listWorkflows(namespace: string): RepositoryReturn<ReviewWorkflow[]>;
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
