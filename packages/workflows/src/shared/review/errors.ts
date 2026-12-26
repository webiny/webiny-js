import type { ReviewActiveOnTrashAction } from "./ReviewActiveOnTrashAction.js";
import type { ReviewState } from "./ReviewState.js";
import type { ReviewTransitionName } from "./ReviewTransitionName.js";
import type { StepState } from "./StepState.js";
import type { WorkflowBlockingReview } from "~/shared/workflow/WorkflowBlockingReview.js";

export const ReviewErrorCode = {
    NotFound: "Workflows/Review/NotFound",
    Validation: "Workflows/Review/ValidationError",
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
    reason: string;
}

export interface ReviewAlreadyActiveErrorData {
    reviewId: string;
    targetRevisionId: string;
}

export interface ReviewWorkflowNotFoundErrorData {
    model: string;
}

export interface ReviewActiveOnTrashErrorData {
    model: string;
    action: ReviewActiveOnTrashAction;
    reviews: WorkflowBlockingReview[];
}
