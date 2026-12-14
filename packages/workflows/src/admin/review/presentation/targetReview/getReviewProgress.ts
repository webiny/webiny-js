import type { Review } from "~/admin/review/domain/types.js";
import type { TargetReviewProgressVm } from "./abstractions.js";
import { StepState } from "~/shared/review/StepState.js";

// "n of N steps approved" (README 6).
export const getReviewProgress = (review: Review): TargetReviewProgressVm => {
    const approved = review.steps.filter(step => step.state === StepState.Approved).length;

    return { approved, total: review.steps.length };
};
