import { Review } from "~/api/domain/review/Review.js";
import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import { StepRunStaleCheckService as Abstraction } from "./abstractions.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";

class StepRunStaleCheckServiceImpl implements Abstraction.Interface {
    public constructor(
        private repository: ReviewRepository.Interface,
        private logger: Logger.Interface
    ) {}

    public async isStale({
        reviewId,
        stepId,
        task
    }: Abstraction.Params): Promise<Result<boolean, ReviewPersistenceError>> {
        try {
            const current = await this.repository.get(reviewId);
            if (current.isFail()) {
                if (current.error instanceof ReviewNotFoundError) {
                    return Result.ok(true);
                }
                // Fail closed: a failed read must not read as "not stale".
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(current.error),
                        taskId: task.id,
                        reviewId,
                        stepId
                    },
                    "Could not read the review to check the step is current."
                );
                if (current.error instanceof ReviewPersistenceError) {
                    return Result.fail(current.error);
                }
                return Result.fail(new ReviewPersistenceError(current.error));
            }
            return Result.ok(
                Review.fromData(current.value).staleStepRunReason(stepId, task) !== null
            );
        } catch (error) {
            this.logger.error(
                { err: error, taskId: task.id, reviewId, stepId },
                "Could not read the review to check the step is current."
            );
            return Result.fail(new ReviewPersistenceError(error as Error));
        }
    }
}

export const StepRunStaleCheckService = Abstraction.createImplementation({
    implementation: StepRunStaleCheckServiceImpl,
    dependencies: [ReviewRepository, Logger]
});
