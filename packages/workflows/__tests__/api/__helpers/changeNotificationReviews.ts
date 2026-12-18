import type { ReviewData } from "~/api/domain/review/types.js";
import { reviewer } from "./fixtures.js";
import { createNotificationReview } from "./notificationReviews.js";

export const createChangeReview = (currentOwnerId: string | null = reviewer.id): ReviewData => {
    const review = createNotificationReview();
    review.currentStepId = "legal";
    review.currentStepState = "inReview";
    review.currentOwnerId = currentOwnerId;
    return review;
};
