import type { WorkflowBlockingReview } from "./WorkflowBlockingReview.js";
import type { WorkflowIdentity } from "./WorkflowIdentity.js";

export const WorkflowErrorCode = {
    NotFound: "Workflows/Workflow/NotFound",
    Conflict: "Workflows/Workflow/Conflict",
    Validation: "Workflows/Workflow/Validation",
    Persistence: "Workflows/Workflow/Persistence",
    HasActiveReviews: "Workflows/Workflow/HasActiveReviews"
} as const;

export interface WorkflowNotFoundErrorData {
    id: string;
}

export interface WorkflowConflictErrorData {
    savedOn: string;
    savedBy: WorkflowIdentity;
}

/*
 * Where a validation problem is (R267, R288). `stepId` is null for a problem of the whole
 * workflow; `field` is null when no field can be named; `workflowId` is the other workflow of the
 * duplicate-model error; `ruleId` is the routing rule of a rule-level failure, null otherwise.
 */
export interface WorkflowValidationErrorData {
    stepId: string | null;
    field: string | null;
    workflowId: string | null;
    ruleId: string | null;
}

export interface WorkflowHasActiveReviewsErrorData {
    // The exact number of reviews in progress, regardless of what the caller can read (D115).
    count: number;
    // The reviews blocking the delete; app wrappers keep the first 5 the caller can read (R57).
    reviews: WorkflowBlockingReview[];
}
