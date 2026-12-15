import { ReviewState } from "./ReviewState.js";
import { StepState } from "./StepState.js";
import type { ReviewSystemWorkflow } from "./ReviewSystemWorkflow.js";

export interface SystemWorkflowStep {
    id: string;
    title: string;
    state: StepState;
}

export interface SystemWorkflowReview {
    workflowId: string;
    state: ReviewState;
    steps: SystemWorkflowStep[];
}

export class SystemWorkflow {
    private constructor() {}

    public static fromReview(review: SystemWorkflowReview | null): ReviewSystemWorkflow | null {
        if (!review || review.state === ReviewState.Cancelled) {
            return null;
        }
        const current =
            review.steps.find(step => step.state !== StepState.Approved) ?? review.steps.at(-1);
        if (!current) {
            return null;
        }
        return {
            workflowId: review.workflowId,
            reviewState: SystemWorkflow.deriveReviewState(current.state),
            stepId: current.id,
            stepName: current.title,
            stepState: current.state
        };
    }

    public static deriveReviewState(stepState: StepState): ReviewState {
        if (stepState === StepState.Rejected) {
            return ReviewState.Rejected;
        }
        if (stepState === StepState.Approved) {
            return ReviewState.Approved;
        }
        if (stepState === StepState.Overridden) {
            return ReviewState.Overridden;
        }
        return ReviewState.InProgress;
    }
}
