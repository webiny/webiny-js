import type { TargetReviewOpenAction } from "../targetReview/abstractions.js";
import type { ReviewActionRequest } from "./ReviewActionRequest.js";

export class ReviewActionOpen {
    static toRequest(openAction: TargetReviewOpenAction | null): ReviewActionRequest | null {
        if (openAction === null || openAction.reviewId === null || openAction.kind === "request") {
            return null;
        }
        return {
            kind: openAction.kind,
            reviewId: openAction.reviewId,
            stepId: openAction.stepId,
            context: "editor"
        };
    }
}
