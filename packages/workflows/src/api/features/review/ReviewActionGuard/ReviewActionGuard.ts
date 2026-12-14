import { Result } from "@webiny/feature/api";
import { CurrentReviewViewer } from "~/api/features/identity/CurrentReviewViewer/index.js";
import { GetReviewUseCase } from "~/api/features/review/GetReview/index.js";
import { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import { ReviewNotFoundError, ReviewPersistenceError } from "~/api/domain/review/errors.js";
import { ReviewTargetReadAccess } from "~/api/features/review/ReviewTargetReadAccess/index.js";
import { ReviewActionGuard as Abstraction } from "./abstractions.js";

class ReviewActionGuardImpl implements Abstraction.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private getReview: GetReviewUseCase.Interface,
        private readAccesses: ReviewTargetReadAccess.Interface[]
    ) {}

    public async authorize(params: Abstraction.Params): Abstraction.Return {
        // A failed team or permission load is a persistence error, never a rejection (R87).
        let viewer: Awaited<CurrentReviewViewer.Return>;
        try {
            viewer = await this.viewer.get();
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        if (viewer.isFail()) {
            return Result.fail(viewer.error);
        }

        const review = await this.getReview.execute({ id: params.reviewId });
        if (review.isFail()) {
            return Result.fail(review.error);
        }
        const readAccess = this.readAccesses.findLast(item => item.canHandle(review.value.model));
        if (!readAccess) {
            return Result.fail(new ReviewNotFoundError({ id: params.reviewId }));
        }

        // A failed read or access check is a persistence error (R87).
        let canRead: boolean;
        try {
            canRead = await readAccess.canCurrentIdentityRead({
                model: review.value.model,
                targetId: review.value.targetId,
                targetRevisionId: review.value.targetRevisionId
            });
        } catch (error) {
            return Result.fail(new ReviewPersistenceError(error));
        }
        if (!canRead) {
            return Result.fail(new WorkflowsNotAuthorizedError({ action: params.action }));
        }

        return Result.ok({ review: review.value, viewer: viewer.value });
    }
}

export const ReviewActionGuard = Abstraction.createImplementation({
    implementation: ReviewActionGuardImpl,
    dependencies: [
        CurrentReviewViewer,
        GetReviewUseCase,
        [ReviewTargetReadAccess, { multiple: true }]
    ]
});
