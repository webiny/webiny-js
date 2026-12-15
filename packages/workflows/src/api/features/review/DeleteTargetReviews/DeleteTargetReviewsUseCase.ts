import { Result } from "@webiny/feature/api";
import { ConcurrencySlots } from "@webiny/utils";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { CleanupTaskSubtreeUseCase } from "@webiny/background-tasks/api/features/CleanupTaskSubtree/index.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { AssignmentRepository } from "~/api/domain/assignment/abstractions/AssignmentRepository.js";
import { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import { Review } from "~/api/domain/review/Review.js";
import { ReviewTaskAbortService } from "~/api/features/stepRun/ReviewTaskAbortService/index.js";
import { DeleteTargetReviewsUseCase as DeleteTargetReviewsUseCaseAbstraction } from "./abstractions.js";

type AssignmentListPage = Awaited<ReturnType<AssignmentRepository.Interface["list"]>>;

const REVIEW_BATCH_SIZE = 50;
const ASSIGNMENT_PAGE_SIZE = 100;
const CLEANUP_CONCURRENCY = 5;

interface TaskCleanup {
    reviewId: string;
    taskId: string;
}

class DeleteTargetReviewsUseCaseImpl implements DeleteTargetReviewsUseCaseAbstraction.Interface {
    constructor(
        private reviewRepository: ReviewRepository.Interface,
        private assignmentRepository: AssignmentRepository.Interface,
        private taskAbort: ReviewTaskAbortService.Interface,
        private cleanupTask: CleanupTaskSubtreeUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async execute(
        input: DeleteTargetReviewsUseCaseAbstraction.Input
    ): DeleteTargetReviewsUseCaseAbstraction.Return {
        const listed = await this.reviewRepository.listByTargets({
            model: input.model,
            targetIds: input.targetIds
        });
        if (listed.isFail()) {
            return Result.fail(listed.error);
        }
        const reviews = listed.value.filter(review => {
            return !input.targetRevisionId || review.targetRevisionId === input.targetRevisionId;
        });

        const deletedReviewIds: string[] = [];
        for (const batch of DeleteTargetReviewsUseCaseImpl.chunk(reviews, REVIEW_BATCH_SIZE)) {
            const reviewIds = batch.map(review => review.id);

            const recordIds: string[] = [];
            let after: string | null = null;
            do {
                // oxlint-disable-next-line no-await-in-loop -- one query per page of the batch's records.
                const page: AssignmentListPage = await this.assignmentRepository.list({
                    where: { reviewId_in: reviewIds },
                    limit: ASSIGNMENT_PAGE_SIZE,
                    after
                });
                if (page.isFail()) {
                    return Result.fail(new ReviewPersistenceError(page.error));
                }
                recordIds.push(...page.value.items.map(item => item.id));
                after = page.value.meta.hasMoreItems ? page.value.meta.cursor : null;
            } while (after);

            // oxlint-disable-next-line no-await-in-loop -- one repository delete call per batch of reviews.
            const recordsDeleted = await this.assignmentRepository.deleteMany(recordIds);
            if (recordsDeleted.isFail()) {
                return Result.fail(new ReviewPersistenceError(recordsDeleted.error));
            }
            // oxlint-disable-next-line no-await-in-loop -- one repository delete call per batch of reviews.
            const deleted = await this.reviewRepository.deleteMany(reviewIds);
            if (deleted.isFail()) {
                return Result.fail(deleted.error);
            }
            deletedReviewIds.push(...reviewIds);

            const runningTaskIds: string[] = [];
            const cleanups: TaskCleanup[] = [];
            for (const review of batch) {
                const aggregate = Review.fromData(review);
                const runningTaskId = aggregate.getRunningTaskId();
                if (runningTaskId) {
                    runningTaskIds.push(runningTaskId);
                }
                for (const taskId of aggregate.getTaskIds()) {
                    cleanups.push({ reviewId: review.id, taskId });
                }
            }
            // oxlint-disable-next-line no-await-in-loop -- one abort call per batch of reviews.
            await this.taskAbort.abort({
                taskIds: runningTaskIds,
                message: "The review was deleted."
            });

            const slots = new ConcurrencySlots(CLEANUP_CONCURRENCY);
            const runs = cleanups.map(async cleanup => {
                await slots.acquire();
                try {
                    await this.cleanupTask.execute(cleanup.taskId);
                } catch (error) {
                    this.logger.error(
                        { err: error, reviewId: cleanup.reviewId, taskId: cleanup.taskId },
                        "Could not clean up the background task of a deleted review."
                    );
                } finally {
                    slots.release();
                }
            });
            // oxlint-disable-next-line no-await-in-loop -- one concurrency-limited cleanup run per batch of reviews.
            await Promise.all(runs);
        }

        return Result.ok({ deletedReviewIds });
    }

    private static chunk<T>(items: T[], size: number): T[][] {
        const chunks: T[][] = [];
        for (let index = 0; index < items.length; index += size) {
            chunks.push(items.slice(index, index + size));
        }
        return chunks;
    }
}

export const DeleteTargetReviewsUseCase =
    DeleteTargetReviewsUseCaseAbstraction.createImplementation({
        implementation: DeleteTargetReviewsUseCaseImpl,
        dependencies: [
            ReviewRepository,
            AssignmentRepository,
            ReviewTaskAbortService,
            CleanupTaskSubtreeUseCase,
            Logger
        ]
    });
