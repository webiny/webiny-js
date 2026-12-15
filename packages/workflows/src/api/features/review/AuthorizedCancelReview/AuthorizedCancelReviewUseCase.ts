import { ReviewViewerPolicy } from "~/api/domain/review/ReviewViewerPolicy.js";
import { Result } from "@webiny/feature/api";
import { CancelReviewUseCase } from "~/api/features/review/CancelReview/index.js";
import { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import { ReviewActionGuard } from "../ReviewActionGuard/index.js";
import { AuthorizedCancelReviewUseCase as UseCase } from "./abstractions.js";

class AuthorizedCancelReviewUseCaseImpl implements UseCase.Interface {
    public constructor(
        private guard: ReviewActionGuard.Interface,
        private cancelReview: CancelReviewUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const authorized = await this.guard.authorize({
            reviewId: input.reviewId,
            action: "cancel this review"
        });
        if (authorized.isFail()) {
            return Result.fail(authorized.error);
        }

        const { review, viewer } = authorized.value;
        // Permission only: the review's state is the engine's to report (1b R41).
        if (!ReviewViewerPolicy.for(viewer).canCancel(review)) {
            return Result.fail(
                new WorkflowsNotAuthorizedError({
                    action: "cancel a review requested by someone else"
                })
            );
        }

        return this.cancelReview.execute({ reviewId: input.reviewId, actor: viewer.actor });
    }
}

export const AuthorizedCancelReviewUseCase = UseCase.createImplementation({
    implementation: AuthorizedCancelReviewUseCaseImpl,
    dependencies: [ReviewActionGuard, CancelReviewUseCase]
});
