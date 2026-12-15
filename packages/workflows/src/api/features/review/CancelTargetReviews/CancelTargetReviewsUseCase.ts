import { Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import { ReviewNotificationQueue } from "~/api/features/notifications/ReviewNotificationQueue/index.js";
import { CancelReviewUseCase } from "../CancelReview/abstractions.js";
import { CancelTargetReviewsUseCase as CancelTargetReviewsUseCaseAbstraction } from "./abstractions.js";

class CancelTargetReviewsUseCaseImpl implements CancelTargetReviewsUseCaseAbstraction.Interface {
    constructor(
        private cancelReview: CancelReviewUseCase.Interface,
        private notifications: ReviewNotificationQueue.Interface
    ) {}

    async execute(
        input: CancelTargetReviewsUseCaseAbstraction.Input
    ): CancelTargetReviewsUseCaseAbstraction.Return {
        return this.notifications.batch(() => this.cancelAll(input));
    }

    private async cancelAll(
        input: CancelTargetReviewsUseCaseAbstraction.Input
    ): CancelTargetReviewsUseCaseAbstraction.Return {
        const cancelled: ReviewData[] = [];
        for (const review of input.reviews) {
            if (review.state !== "inProgress") {
                continue;
            }
            // oxlint-disable-next-line no-await-in-loop -- one cancel (a save and its events) per review; stops at the first failure.
            const result = await this.cancelReview.execute({
                reviewId: review.id,
                actor: input.actor,
                reason: input.reason
            });
            if (result.isFail()) {
                return Result.fail(result.error);
            }
            cancelled.push(result.value);
        }
        return Result.ok(cancelled);
    }
}

export const CancelTargetReviewsUseCase =
    CancelTargetReviewsUseCaseAbstraction.createImplementation({
        implementation: CancelTargetReviewsUseCaseImpl,
        dependencies: [CancelReviewUseCase, ReviewNotificationQueue]
    });
