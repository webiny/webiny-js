import type { ReviewActiveOnTrashErrorData } from "~/shared/review/errors.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";

/*
 * Every review of the collected refusals, once by `reviewId`, in order. Pure.
 */
export const mergeBlockingReviews = (
    collected: ReviewActiveOnTrashErrorData[]
): WorkflowBlockingReview[] => {
    const seen = new Set<string>();
    const reviews: WorkflowBlockingReview[] = [];

    for (const data of collected) {
        for (const review of data.reviews) {
            if (seen.has(review.reviewId)) {
                continue;
            }
            seen.add(review.reviewId);
            reviews.push(review);
        }
    }

    return reviews;
};
