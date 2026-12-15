import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ReviewStepRunGoneError } from "~/admin/domain/review/errors.js";
import { TargetReviewNotFoundError } from "~/admin/domain/review/errors.js";
import type { WorkflowAppKind } from "~/admin/domain/WorkflowAppKind.js";
import type { ReviewListPage } from "~/admin/review/domain/ReviewListPage.js";
import type { Review } from "~/admin/review/domain/types.js";
import type { ReviewStepRunInfo } from "~/admin/review/domain/types.js";
import type { ReviewWithFlags } from "~/admin/review/domain/types.js";
import type { ReviewWorkflow } from "~/admin/review/domain/types.js";
import type { StepCandidate } from "~/admin/review/domain/types.js";
import { ReviewGateway } from "~/admin/review/gateway/abstractions.js";
import type { WorkflowDto } from "~/admin/review/gateway/dto.js";
import { ReviewDtoMapper } from "~/admin/review/gateway/ReviewDtoMapper.js";
import { ReviewRepository as RepositoryAbstraction } from "./abstractions.js";
import type { ReviewTarget } from "~/admin/review/domain/types.js";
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

const mapWorkflows = (dtos: WorkflowDto[]): ReviewWorkflow[] => {
    return dtos.map(ReviewDtoMapper.workflow);
};

/*
 * Maps the routing gateway's DTOs to the domain and caches the workflow list per app (R350). The
 * cache holds the load's promise, so concurrent and later reads of one app share one request. A
 * failed load is forgotten only while it is still the cached one, so a load dropped by
 * `invalidateWorkflows` that settles later never touches the newer one. What the gateway throws is
 * the failed `Result`, unchanged.
 */
class ReviewRepositoryImpl implements RepositoryAbstraction.Interface {
    private workflows = new Map<WorkflowAppKind, Promise<ReviewWorkflow[]>>();

    constructor(private gateway: ReviewGateway.Interface) {}

    async listWorkflows(namespace: string): RepositoryAbstraction.Return<ReviewWorkflow[]> {
        let app: WorkflowAppKind;
        try {
            app = this.gateway.getApp(namespace);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        let loading = this.workflows.get(app);
        if (!loading) {
            loading = this.gateway.listWorkflows(app).then(mapWorkflows);
            this.workflows.set(app, loading);
        }

        try {
            return Result.ok(await loading);
        } catch (error) {
            if (this.workflows.get(app) === loading) {
                this.workflows.delete(app);
            }
            return Result.fail(DomainError.from(error));
        }
    }

    invalidateWorkflows(app: WorkflowAppKind): void {
        this.workflows.delete(app);
    }

    async getTargetReview(
        params: ReviewTarget
    ): RepositoryAbstraction.Return<ReviewWithFlags, TargetReviewNotFoundError> {
        const result = await this.call(() => this.gateway.getTargetReview(params));
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        if (!result.value) {
            return Result.fail(new TargetReviewNotFoundError(params));
        }
        return Result.ok(ReviewDtoMapper.reviewWithFlags(result.value));
    }

    getReview(params: GetReviewParams): RepositoryAbstraction.Return<ReviewWithFlags> {
        return this.call(async () =>
            ReviewDtoMapper.reviewWithFlags(await this.gateway.getReview(params))
        );
    }

    listStepCandidates(
        params: ListStepCandidatesParams
    ): RepositoryAbstraction.Return<StepCandidate[]> {
        return this.call(async () => {
            const dtos = await this.gateway.listStepCandidates(params);
            return dtos.map(ReviewDtoMapper.stepCandidate);
        });
    }

    listReviewStepCandidates(
        params: ListReviewStepCandidatesParams
    ): RepositoryAbstraction.Return<StepCandidate[]> {
        return this.call(async () => {
            const dtos = await this.gateway.listReviewStepCandidates(params);
            return dtos.map(ReviewDtoMapper.stepCandidate);
        });
    }

    async getStepRun(
        params: GetStepRunParams
    ): RepositoryAbstraction.Return<ReviewStepRunInfo, ReviewStepRunGoneError> {
        const result = await this.call(() => this.gateway.getStepRun(params));
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        if (!result.value) {
            return Result.fail(
                new ReviewStepRunGoneError({
                    reviewId: params.reviewId,
                    stepId: params.stepId,
                    taskId: params.taskId
                })
            );
        }
        return Result.ok(ReviewDtoMapper.stepRunInfo(result.value));
    }

    listReviews(params: ListReviewsGatewayParams): RepositoryAbstraction.Return<ReviewListPage> {
        return this.call(async () => {
            const result = await this.gateway.listReviews(params);
            const items = result.data.map(ReviewDtoMapper.reviewWithFlags);
            return { items, meta: result.meta ?? { cursor: null, hasMoreItems: false } };
        });
    }

    listReviewsAcrossApps(
        params: ListReviewsAcrossAppsGatewayParams
    ): RepositoryAbstraction.Return<ReviewListPage> {
        return this.call(async () => {
            const result = await this.gateway.listReviewsAcrossApps(params);
            const items = result.data.map(ReviewDtoMapper.reviewWithFlags);
            return { items, meta: result.meta ?? { cursor: null, hasMoreItems: false } };
        });
    }

    requestReview(params: RequestReviewParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () =>
            ReviewDtoMapper.review(await this.gateway.requestReview(params))
        );
    }

    startStep(params: ReviewStepRef): RepositoryAbstraction.Return<Review> {
        return this.call(async () => ReviewDtoMapper.review(await this.gateway.startStep(params)));
    }

    takeOverStep(params: TakeOverReviewParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () =>
            ReviewDtoMapper.review(await this.gateway.takeOverStep(params))
        );
    }

    reassignStep(params: ReassignReviewParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () =>
            ReviewDtoMapper.review(await this.gateway.reassignStep(params))
        );
    }

    approveStep(params: ApproveReviewParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () =>
            ReviewDtoMapper.review(await this.gateway.approveStep(params))
        );
    }

    rejectStep(params: RejectReviewParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () => ReviewDtoMapper.review(await this.gateway.rejectStep(params)));
    }

    cancelReview(params: CancelReviewParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () =>
            ReviewDtoMapper.review(await this.gateway.cancelReview(params))
        );
    }

    restartStep(params: ReviewStepRef): RepositoryAbstraction.Return<Review> {
        return this.call(async () =>
            ReviewDtoMapper.review(await this.gateway.restartStep(params))
        );
    }

    cancelForDelete(params: CancelForDeleteParams): RepositoryAbstraction.Return<Review[]> {
        return this.call(async () => {
            const dtos = await this.gateway.cancelForDelete(params);
            return dtos.map(ReviewDtoMapper.review);
        });
    }

    listBlockingReviews(
        params: ListBlockingReviewsParams
    ): RepositoryAbstraction.Return<WorkflowBlockingReview[]> {
        return this.call(async () => {
            const dtos = await this.gateway.listBlockingReviews(params);
            return dtos.map(ReviewDtoMapper.blockingReview);
        });
    }

    // What the gateway throws is the failed `Result`, unchanged.
    private async call<T>(run: () => Promise<T>): RepositoryAbstraction.Return<T> {
        try {
            return Result.ok(await run());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ReviewRepository = RepositoryAbstraction.createImplementation({
    implementation: ReviewRepositoryImpl,
    dependencies: [ReviewGateway]
});
