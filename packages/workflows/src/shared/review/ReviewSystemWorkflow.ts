import type { ReviewState } from "./ReviewState.js";
import type { StepState } from "./StepState.js";

// The value of `system.workflow` on the target revision (spec 4.5).
export interface ReviewSystemWorkflow {
    workflowId: string;
    reviewState: ReviewState;
    stepId: string;
    stepName: string;
    stepState: StepState;
}
