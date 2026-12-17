import { Result } from "@webiny/feature/api";
import { ConcurrencySlots } from "@webiny/utils";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { Review } from "~/api/domain/review/Review.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import { SyncTargetFolderUseCase as SyncTargetFolderUseCaseAbstraction } from "./abstractions.js";

const UPDATE_CONCURRENCY = 5;

// A full rewrite of the review can race a concurrent step action; the window is small and accepted.
class SyncTargetFolderUseCaseImpl implements SyncTargetFolderUseCaseAbstraction.Interface {
    constructor(private reviewRepository: ReviewRepository.Interface) {}

    async execute(
        input: SyncTargetFolderUseCaseAbstraction.Input
    ): SyncTargetFolderUseCaseAbstraction.Return {
        const listed = await this.reviewRepository.listByTarget({
            model: input.model,
            targetId: input.targetId
        });
        if (listed.isFail()) {
            return Result.fail(listed.error);
        }

        const changed: ReviewData[] = [];
        for (const data of listed.value) {
            if (!data.isActive) {
                continue;
            }
            const review = Review.fromData(data);
            if (review.setTargetFolder({ id: input.folder, type: input.folderType })) {
                changed.push(review.toData());
            }
        }

        const updatedReviewIds: string[] = [];
        const failures: SyncTargetFolderUseCaseAbstraction.Error[] = [];
        const slots = new ConcurrencySlots(UPDATE_CONCURRENCY);
        const runs = changed.map(async review => {
            await slots.acquire();
            try {
                const updated = await this.reviewRepository.update(review);
                if (updated.isFail()) {
                    failures.push(updated.error);
                    return;
                }
                updatedReviewIds.push(review.id);
            } finally {
                slots.release();
            }
        });
        await Promise.all(runs);
        const [failure] = failures;
        if (failure) {
            return Result.fail(failure);
        }

        return Result.ok({ updatedReviewIds });
    }
}

export const SyncTargetFolderUseCase = SyncTargetFolderUseCaseAbstraction.createImplementation({
    implementation: SyncTargetFolderUseCaseImpl,
    dependencies: [ReviewRepository]
});
