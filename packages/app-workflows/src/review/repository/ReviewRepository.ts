import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ReviewStepRunGoneError } from "~/domain/review/errors.js";
import { TargetReviewNotFoundError } from "~/domain/review/errors.js";
import type { WorkflowAppKind } from "~/domain/WorkflowAppKind.js";
import type { ReviewListPage } from "~/review/domain/ReviewListPage.js";
import type { BlockingReview } from "~/review/domain/types.js";
import type { Review } from "~/review/domain/types.js";
import type { ReviewStepRunInfo } from "~/review/domain/types.js";
import type { ReviewWithFlags } from "~/review/domain/types.js";
import type { ReviewWorkflow } from "~/review/domain/types.js";
import type { StepCandidate } from "~/review/domain/types.js";
import { ReviewGateway } from "~/review/gateway/abstractions.js";
import type { WorkflowDto } from "~/review/gateway/dto.js";
import { mapBlockingReview } from "~/review/gateway/mapBlockingReview.js";
import { mapReview } from "~/review/gateway/mapReview.js";
import { mapReviewWithFlags } from "~/review/gateway/mapReviewWithFlags.js";
import { mapStepCandidate } from "~/review/gateway/mapStepCandidate.js";
import { mapStepRunInfo } from "~/review/gateway/mapStepRunInfo.js";
import { mapWorkflow } from "~/review/gateway/mapWorkflow.js";
import { ReviewRepository as RepositoryAbstraction } from "./abstractions.js";
import type { ReviewTarget } from "~/review/domain/types.js";
import type { CancelForDeleteParams } from "~/review/appGateway/IReviewAppGateway.js";
import type { ListBlockingReviewsParams } from "~/review/appGateway/IReviewAppGateway.js";
import type { ListStepCandidatesParams } from "~/review/appGateway/IReviewAppGateway.js";
import type { RequestReviewParams } from "~/review/appGateway/IReviewAppGateway.js";
import type { ApproveReviewGatewayParams } from "~/review/gateway/params.js";
import type { CancelReviewGatewayParams } from "~/review/gateway/params.js";
import type { GetReviewGatewayParams } from "~/review/gateway/params.js";
import type { GetStepRunGatewayParams } from "~/review/gateway/params.js";
import type { ListReviewStepCandidatesGatewayParams } from "~/review/gateway/params.js";
import type { ListReviewsAcrossAppsGatewayParams } from "~/review/gateway/params.js";
import type { ListReviewsGatewayParams } from "~/review/gateway/params.js";
import type { ReassignReviewGatewayParams } from "~/review/gateway/params.js";
import type { RejectReviewGatewayParams } from "~/review/gateway/params.js";
import type { ReviewStepGatewayParams } from "~/review/gateway/params.js";
import type { TakeOverReviewGatewayParams } from "~/review/gateway/params.js";

const mapWorkflows = (dtos: WorkflowDto[]): ReviewWorkflow[] => {
    return dtos.map(mapWorkflow);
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
        return Result.ok(mapReviewWithFlags(result.value));
    }

    getReview(params: GetReviewGatewayParams): RepositoryAbstraction.Return<ReviewWithFlags> {
        return this.call(async () => mapReviewWithFlags(await this.gateway.getReview(params)));
    }

    listStepCandidates(
        params: ListStepCandidatesParams
    ): RepositoryAbstraction.Return<StepCandidate[]> {
        return this.call(async () => {
            const dtos = await this.gateway.listStepCandidates(params);
            return dtos.map(mapStepCandidate);
        });
    }

    listReviewStepCandidates(
        params: ListReviewStepCandidatesGatewayParams
    ): RepositoryAbstraction.Return<StepCandidate[]> {
        return this.call(async () => {
            const dtos = await this.gateway.listReviewStepCandidates(params);
            return dtos.map(mapStepCandidate);
        });
    }

    async getStepRun(
        params: GetStepRunGatewayParams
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
        return Result.ok(mapStepRunInfo(result.value));
    }

    listReviews(params: ListReviewsGatewayParams): RepositoryAbstraction.Return<ReviewListPage> {
        return this.call(async () => {
            const result = await this.gateway.listReviews(params);
            const items = result.data.map(mapReviewWithFlags);
            return { items, meta: result.meta ?? { cursor: null, hasMoreItems: false } };
        });
    }

    listReviewsAcrossApps(
        params: ListReviewsAcrossAppsGatewayParams
    ): RepositoryAbstraction.Return<ReviewListPage> {
        return this.call(async () => {
            const result = await this.gateway.listReviewsAcrossApps(params);
            const items = result.data.map(mapReviewWithFlags);
            return { items, meta: result.meta ?? { cursor: null, hasMoreItems: false } };
        });
    }

    requestReview(params: RequestReviewParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () => mapReview(await this.gateway.requestReview(params)));
    }

    startStep(params: ReviewStepGatewayParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () => mapReview(await this.gateway.startStep(params)));
    }

    takeOverStep(params: TakeOverReviewGatewayParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () => mapReview(await this.gateway.takeOverStep(params)));
    }

    reassignStep(params: ReassignReviewGatewayParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () => mapReview(await this.gateway.reassignStep(params)));
    }

    approveStep(params: ApproveReviewGatewayParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () => mapReview(await this.gateway.approveStep(params)));
    }

    rejectStep(params: RejectReviewGatewayParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () => mapReview(await this.gateway.rejectStep(params)));
    }

    cancelReview(params: CancelReviewGatewayParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () => mapReview(await this.gateway.cancelReview(params)));
    }

    restartStep(params: ReviewStepGatewayParams): RepositoryAbstraction.Return<Review> {
        return this.call(async () => mapReview(await this.gateway.restartStep(params)));
    }

    cancelForDelete(params: CancelForDeleteParams): RepositoryAbstraction.Return<Review[]> {
        return this.call(async () => {
            const dtos = await this.gateway.cancelForDelete(params);
            return dtos.map(mapReview);
        });
    }

    listBlockingReviews(
        params: ListBlockingReviewsParams
    ): RepositoryAbstraction.Return<BlockingReview[]> {
        return this.call(async () => {
            const dtos = await this.gateway.listBlockingReviews(params);
            return dtos.map(mapBlockingReview);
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
