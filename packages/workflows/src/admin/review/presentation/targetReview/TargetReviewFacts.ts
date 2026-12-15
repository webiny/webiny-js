import type { Review } from "~/admin/review/domain/types.js";
import type { ReviewStep } from "~/admin/review/domain/types.js";
import type { TargetReviewKind } from "./abstractions.js";
import type { TargetReviewStatus } from "./abstractions.js";
import type { TargetReviewProgressVm } from "./abstractions.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";

export interface DisplayStep {
    step: ReviewStep;
    index: number;
    total: number;
}

export class TargetReviewFacts {
    static kind(status: TargetReviewStatus, review: Review | null): TargetReviewKind {
        if (status !== "active" || review === null) {
            return "none";
        }
        if (review.state === ReviewState.Approved) {
            return "approved";
        }
        if (review.state === ReviewState.Overridden) {
            return "overridden";
        }
        if (review.state === ReviewState.Rejected) {
            return "rejected";
        }
        if (review.state === ReviewState.InProgress) {
            return "inProgress";
        }
        return "none";
    }

    static progress(review: Review): TargetReviewProgressVm {
        const approved = review.steps.filter(step => step.state === StepState.Approved).length;

        return { approved, total: review.steps.length };
    }

    static displayStep(review: Review): DisplayStep | null {
        const steps = review.steps;
        if (steps.length === 0) {
            return null;
        }

        let index = -1;
        if (review.currentStepId !== null) {
            index = steps.findIndex(step => step.id === review.currentStepId);
        }
        if (index === -1 && review.state === ReviewState.Rejected) {
            index = steps.findIndex(step => step.state === StepState.Rejected);
        }
        if (index === -1 && review.state === ReviewState.Approved) {
            index = steps.length - 1;
        }
        if (index === -1) {
            index = steps.findIndex(step => step.state !== StepState.Approved);
        }
        if (index === -1) {
            index = steps.length - 1;
        }

        return { step: steps[index], index, total: steps.length };
    }
}
