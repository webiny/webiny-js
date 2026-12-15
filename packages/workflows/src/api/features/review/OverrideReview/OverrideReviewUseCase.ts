import { Result } from "@webiny/feature/api";
import { Review } from "~/api/domain/review/Review.js";
import { ReviewTargetSyncError } from "~/api/domain/review/errors.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { ReviewTaskAbortService } from "~/api/features/stepRun/ReviewTaskAbortService/index.js";
import { ReviewSaver } from "../ReviewSaver/abstractions.js";
import { OverrideReviewUseCase as OverrideReviewUseCaseAbstraction } from "./abstractions.js";

class OverrideReviewUseCaseImpl implements OverrideReviewUseCaseAbstraction.Interface {
    constructor(
        private repository: ReviewRepository.Interface,
        private saver: ReviewSaver.Interface,
        private taskAbort: ReviewTaskAbortService.Interface
    ) {}

    async execute(
        input: OverrideReviewUseCaseAbstraction.Input
    ): OverrideReviewUseCaseAbstraction.Return {
        const loaded = await this.repository.getActiveByTarget({
            model: input.model,
            targetRevisionId: input.targetRevisionId
        });
        if (loaded.isFail()) {
            return Result.fail(loaded.error);
        }
        if (!loaded.value) {
            return Result.ok(null);
        }
        const review = Review.fromData(loaded.value);

        if (review.checkOverride().isFail()) {
            return Result.ok(null);
        }

        const runningTaskId = review.getRunningTaskId();

        const overridden = review.override({
            actor: input.actor,
            now: new Date().toISOString()
        });
        if (overridden.isFail()) {
            return Result.ok(null);
        }

        const saved = await this.saver.save(review);
        if (saved.isOk() || saved.error instanceof ReviewTargetSyncError) {
            await this.taskAbort.abort({
                taskIds: runningTaskId ? [runningTaskId] : [],
                message: "The review was force published."
            });
        }
        return saved;
    }
}

export const OverrideReviewUseCase = OverrideReviewUseCaseAbstraction.createImplementation({
    implementation: OverrideReviewUseCaseImpl,
    dependencies: [ReviewRepository, ReviewSaver, ReviewTaskAbortService]
});
