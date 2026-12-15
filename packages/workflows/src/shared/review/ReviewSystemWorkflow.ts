import type { ReviewState } from "./ReviewState.js";
import type { StepState } from "./StepState.js";

export interface ReviewSystemWorkflow {
    workflowId: string;
    reviewState: ReviewState;
    stepId: string;
    stepName: string;
    stepState: StepState;
}
