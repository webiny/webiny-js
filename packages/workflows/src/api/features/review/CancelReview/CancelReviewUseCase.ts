import { Result } from "@webiny/feature/api";
import { Review } from "~/api/domain/review/Review.js";
import { ReviewTargetSyncError } from "~/api/domain/review/errors.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { ReviewTaskAbortService } from "~/api/features/stepRun/ReviewTaskAbortService/index.js";
import { ReviewSaver } from "../ReviewSaver/abstractions.js";
import { CancelReviewUseCase as CancelReviewUseCaseAbstraction } from "./abstractions.js";

class CancelReviewUseCaseImpl implements CancelReviewUseCaseAbstraction.Interface {
    constructor(
        private repository: ReviewRepository.Interface,
        private saver: ReviewSaver.Interface,
        private taskAbort: ReviewTaskAbortService.Interface
    ) {}

    async execute(
        input: CancelReviewUseCaseAbstraction.Input
    ): CancelReviewUseCaseAbstraction.Return {
        const loaded = await this.repository.get(input.reviewId);
        if (loaded.isFail()) {
            return Result.fail(loaded.error);
        }
        const review = Review.fromData(loaded.value);

        const runningTaskId = review.getRunningTaskId();

        const cancelled = review.cancel({
            actor: input.actor,
            now: new Date().toISOString(),
            reason: input.reason
        });
        if (cancelled.isFail()) {
            return Result.fail(cancelled.error);
        }

        const saved = await this.saver.save(review);
        if (saved.isOk() || saved.error instanceof ReviewTargetSyncError) {
            await this.taskAbort.abort({
                taskIds: runningTaskId ? [runningTaskId] : [],
                message: "The review was cancelled."
            });
        }
        return saved;
    }
}

export const CancelReviewUseCase = CancelReviewUseCaseAbstraction.createImplementation({
    implementation: CancelReviewUseCaseImpl,
    dependencies: [ReviewRepository, ReviewSaver, ReviewTaskAbortService]
});
