import type { ReviewActiveOnTrashAction } from "./ReviewActiveOnTrashAction.js";
import type { ReviewState } from "./ReviewState.js";
import type { ReviewTransitionName } from "./ReviewTransitionName.js";
import type { StepState } from "./StepState.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";

/*
 * The codes of the review errors the admin reads. The API-only codes stay with the API; the
 * admin-only ones stay with the admin.
 */
export const ReviewErrorCode = {
    NotFound: "Workflows/Review/NotFound",
    Validation: "Workflows/Review/Validation",
    InvalidState: "Workflows/Review/InvalidState",
    StepNotCurrent: "Workflows/Review/StepNotCurrent",
    StepRunNotFound: "Workflows/Review/StepRunNotFound",
    AlreadyOwner: "Workflows/Review/AlreadyOwner",
    NotOwner: "Workflows/Review/NotOwner",
    StepNotTakeable: "Workflows/Review/StepNotTakeable",
    StepNotReassignable: "Workflows/Review/StepNotReassignable",
    ReassignTargetInvalid: "Workflows/Review/ReassignTargetInvalid",
    AlreadyActive: "Workflows/Review/AlreadyActive",
    WorkflowNotFound: "Workflows/Review/WorkflowNotFound",
    TargetSync: "Workflows/Review/TargetSync",
    ActiveReviewOnTrash: "Workflows/Review/ActiveReviewOnTrash"
} as const;

export interface ReviewNotFoundErrorData {
    id: string;
}

export interface ReviewInvalidStateErrorData {
    reviewId: string;
    transition: ReviewTransitionName;
    reviewState: ReviewState;
    stepId: string | null;
    stepState: StepState | null;
}

export interface ReviewStepNotCurrentErrorData {
    reviewId: string;
    // The step the caller acted on.
    stepId: string;
    currentStepId: string | null;
}

export interface ReviewStepRunNotFoundErrorData {
    reviewId: string;
    stepId: string;
    taskId: string;
}

export interface ReviewStepErrorData {
    reviewId: string;
    stepId: string;
}

export interface ReviewReassignTargetInvalidErrorData extends ReviewStepErrorData {
    userId: string;
    // One of the fixed routing reasons (R112), never an exclusion's own text (D89, D97).
    reason: string;
}

export interface ReviewAlreadyActiveErrorData {
    reviewId: string;
    targetRevisionId: string;
}

export interface ReviewWorkflowNotFoundErrorData {
    // The namespace (model) no workflow binds.
    model: string;
}

export interface ReviewActiveOnTrashErrorData {
    // Namespace id of the targets.
    model: string;
    action: ReviewActiveOnTrashAction;
    /*
     * Every in-progress review the action would end, each with its target, title and current
     * step; one target for trash and delete, possibly several for `deleteMultiple`.
     */
    reviews: WorkflowBlockingReview[];
}
