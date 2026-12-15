import { Review } from "~/api/domain/review/Review.js";
import { Result } from "@webiny/feature/api";
import { ReviewTargetRemovalGuard as ReviewTargetRemovalGuardAbstraction } from "./abstractions.js";
import { GetBoundWorkflowUseCase } from "~/api/features/workflow/GetBoundWorkflow/index.js";
import { ListReviewsByTargetsUseCase } from "~/api/features/review/ListReviewsByTargets/index.js";
import { ListTargetReviewsUseCase } from "~/api/features/review/ListTargetReviews/index.js";
import { ReviewActiveOnTrashError, ReviewTargetLockedError } from "~/api/domain/review/errors.js";
import type { ReviewData } from "~/api/domain/review/types.js";

class ReviewTargetRemovalGuardImpl implements ReviewTargetRemovalGuardAbstraction.Interface {
    public constructor(
        private getBoundWorkflow: GetBoundWorkflowUseCase.Interface,
        private listReviewsByTargets: ListReviewsByTargetsUseCase.Interface,
        private listTargetReviews: ListTargetReviewsUseCase.Interface
    ) {}

    public async check(
        params: ReviewTargetRemovalGuardAbstraction.Params
    ): ReviewTargetRemovalGuardAbstraction.Return {
        const workflow = await this.getBoundWorkflow.execute({ model: params.model });
        if (workflow.isFail()) {
            return Result.fail(workflow.error);
        }
        if (!workflow.value || params.targetIds.length === 0) {
            return Result.ok();
        }

        const listed = await this.list(params);
        if (listed.isFail()) {
            return Result.fail(listed.error);
        }

        const byTarget = new Map<string, ReviewData[]>();
        for (const review of listed.value) {
            const targetReviews = byTarget.get(review.targetId) ?? [];
            targetReviews.push(review);
            byTarget.set(review.targetId, targetReviews);
        }
        // In the order of the targets, each target's reviews in list order.
        const reviews: ReviewData[] = [];
        for (const targetId of params.targetIds) {
            reviews.push(...(byTarget.get(targetId) ?? []));
        }
        const [first] = reviews;
        if (!first) {
            return Result.ok();
        }

        if (params.action === "move") {
            return Result.fail(
                new ReviewTargetLockedError({
                    reviewId: first.id,
                    model: params.model,
                    targetRevisionId: first.targetRevisionId,
                    reviewState: first.state,
                    action: "move"
                })
            );
        }

        return Result.fail(
            new ReviewActiveOnTrashError({
                model: params.model,
                action: params.action,
                reviews: reviews.map(review => Review.fromData(review).toBlockingReview())
            })
        );
    }

    private async list(params: ReviewTargetRemovalGuardAbstraction.Params) {
        if (params.targetIds.length === 1) {
            return this.listTargetReviews.execute({
                model: params.model,
                targetId: params.targetIds[0],
                targetRevisionId: params.targetRevisionId,
                state: "inProgress"
            });
        }
        return this.listReviewsByTargets.execute({
            model: params.model,
            targetIds: params.targetIds,
            state: "inProgress"
        });
    }
}

export const ReviewTargetRemovalGuard = ReviewTargetRemovalGuardAbstraction.createImplementation({
    implementation: ReviewTargetRemovalGuardImpl,
    dependencies: [GetBoundWorkflowUseCase, ListReviewsByTargetsUseCase, ListTargetReviewsUseCase]
});
