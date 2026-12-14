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

    /*
     * The `system.workflow` value of a target revision (spec 4.5): `null` for no review or a
     * cancelled one (D75). The current step is the first step that is not approved, else the last
     * step (after approve the last step stays current, after reject the rejecting step, D75); the
     * review state follows that step. Derived from the steps, so it does not depend on the stored
     * review-level fields.
     */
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

    // The review state a step in `stepState` puts its review in.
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
