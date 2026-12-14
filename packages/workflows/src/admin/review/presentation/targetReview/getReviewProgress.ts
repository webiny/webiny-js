import type { Review } from "~/admin/review/domain/types.js";
import { StepState } from "~/admin/review/domain/StepState.js";
import type { TargetReviewProgressVm } from "./abstractions.js";

// "n of N steps approved" (README 6).
export const getReviewProgress = (review: Review): TargetReviewProgressVm => {
    const approved = review.steps.filter(step => step.state === StepState.Approved).length;

    return { approved, total: review.steps.length };
};
