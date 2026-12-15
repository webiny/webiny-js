import type { WorkflowBlockingReview } from "./WorkflowBlockingReview.js";
import type { WorkflowIdentity } from "./WorkflowIdentity.js";

export const WorkflowErrorCode = {
    NotFound: "Workflows/Workflow/NotFound",
    Conflict: "Workflows/Workflow/Conflict",
    Validation: "Workflows/Workflow/ValidationError",
    Persistence: "Workflows/Workflow/PersistenceError",
    HasActiveReviews: "Workflows/Workflow/HasActiveReviews"
} as const;

export interface WorkflowNotFoundErrorData {
    id: string;
}

export interface WorkflowConflictErrorData {
    savedOn: string;
    savedBy: WorkflowIdentity;
}

export interface WorkflowValidationErrorData {
    stepId: string | null;
    field: string | null;
    workflowId: string | null;
    ruleId: string | null;
}

export interface WorkflowHasActiveReviewsErrorData {
    count: number;
    reviews: WorkflowBlockingReview[];
}
