import { BaseError } from "@webiny/feature/admin";
import type { ActiveReviewOnTrashData } from "~/admin/review/domain/types.js";
import type { ReviewTarget } from "~/admin/review/domain/types.js";

/*
 * Review errors, with the same codes and data as api-workflows' review errors. An error the API
 * returns arrives as a `DomainError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export interface ReviewNotFoundErrorData {
    id: string;
}

export class ReviewNotFoundError extends BaseError<ReviewNotFoundErrorData> {
    override readonly code = "Workflows/Review/NotFound" as const;

    public constructor(data: ReviewNotFoundErrorData) {
        super({ message: `Review "${data.id}" was not found.`, data });
    }
}

/*
 * Admin-only: the content revision has no review. The API answers a target review read with no
 * review as an empty answer, not an error, so this code exists only in the admin. Callers treat it
 * as "no review", not as a failure.
 */
export class TargetReviewNotFoundError extends BaseError<ReviewTarget> {
    override readonly code = "Workflows/Review/TargetReviewNotFound" as const;

    public constructor(data: ReviewTarget) {
        super({ message: `Revision "${data.targetRevisionId}" has no review.`, data });
    }
}

export class ReviewValidationError extends BaseError {
    override readonly code = "Workflows/Review/Validation" as const;

    public constructor(message: string) {
        super({ message });
    }
}

export interface ReviewInvalidStateErrorData {
    reviewId: string;
    transition: string;
    reviewState: string;
    stepId: string | null;
    stepState: string | null;
}

export class ReviewInvalidStateError extends BaseError<ReviewInvalidStateErrorData> {
    override readonly code = "Workflows/Review/InvalidState" as const;

    public constructor(data: ReviewInvalidStateErrorData) {
        super({
            message: `Cannot ${data.transition} review "${data.reviewId}": the review is "${data.reviewState}" and the current step is "${data.stepState ?? "none"}".`,
            data
        });
    }
}

export interface ReviewStepNotCurrentErrorData {
    reviewId: string;
    // The step the caller acted on.
    stepId: string;
    currentStepId: string | null;
}

// The caller acted on a step that is no longer (or not yet) the current step (R17).
export class ReviewStepNotCurrentError extends BaseError<ReviewStepNotCurrentErrorData> {
    override readonly code = "Workflows/Review/StepNotCurrent" as const;

    public constructor(data: ReviewStepNotCurrentErrorData) {
        super({
            message: `Step "${data.stepId}" is not the current step of review "${data.reviewId}". Reload the review.`,
            data
        });
    }
}

export interface ReviewStepRunNotFoundErrorData {
    reviewId: string;
    stepId: string;
    taskId: string;
}

// The step has no run with this task id (R257): the task id is not one of the step's runs.
export class ReviewStepRunNotFoundError extends BaseError<ReviewStepRunNotFoundErrorData> {
    override readonly code = "Workflows/Review/StepRunNotFound" as const;

    public constructor(data: ReviewStepRunNotFoundErrorData) {
        super({
            message: `Step "${data.stepId}" of review "${data.reviewId}" has no run with task "${data.taskId}".`,
            data
        });
    }
}

/*
 * Admin-only: the run's task record is gone (R257). The API answers it with an empty answer, not
 * an error, so this code exists only in the admin; `Workflows/Review/StepRunNotFound` is the API's
 * different refusal of a task id that is not one of the step's runs.
 */
export class ReviewStepRunGoneError extends BaseError<ReviewStepRunNotFoundErrorData> {
    override readonly code = "Workflows/Review/StepRunGone" as const;

    public constructor(data: ReviewStepRunNotFoundErrorData) {
        super({
            message: `The task "${data.taskId}" of step "${data.stepId}" is gone.`,
            data
        });
    }
}

export interface ReviewStepErrorData {
    reviewId: string;
    stepId: string;
}

export class ReviewAlreadyOwnerError extends BaseError<ReviewStepErrorData> {
    override readonly code = "Workflows/Review/AlreadyOwner" as const;

    public constructor(data: ReviewStepErrorData) {
        super({ message: "You already hold this step.", data });
    }
}

export class ReviewNotOwnerError extends BaseError<ReviewStepErrorData> {
    override readonly code = "Workflows/Review/NotOwner" as const;

    public constructor(data: ReviewStepErrorData) {
        super({ message: "Only the step owner can approve or reject it.", data });
    }
}

export interface ReviewStepOwnerTypeErrorData extends ReviewStepErrorData {
    ownerType: string | null;
}

export class ReviewStepNotTakeableError extends BaseError<ReviewStepOwnerTypeErrorData> {
    override readonly code = "Workflows/Review/StepNotTakeable" as const;

    public constructor(data: ReviewStepOwnerTypeErrorData) {
        super({ message: "AI and automation steps cannot be taken over.", data });
    }
}

export class ReviewStepNotReassignableError extends BaseError<ReviewStepOwnerTypeErrorData> {
    override readonly code = "Workflows/Review/StepNotReassignable" as const;

    public constructor(data: ReviewStepOwnerTypeErrorData) {
        super({ message: "AI and automation steps cannot be reassigned.", data });
    }
}

export interface ReviewReassignTargetInvalidErrorData extends ReviewStepErrorData {
    userId: string;
    // One of the fixed routing reasons (R112).
    reason: string;
}

export class ReviewReassignTargetInvalidError extends BaseError<ReviewReassignTargetInvalidErrorData> {
    override readonly code = "Workflows/Review/ReassignTargetInvalid" as const;

    public constructor(data: ReviewReassignTargetInvalidErrorData) {
        super({ message: `This user cannot review this step: ${data.reason}`, data });
    }
}

export interface ReviewAlreadyActiveErrorData {
    reviewId: string;
    targetRevisionId: string;
}

export class ReviewAlreadyActiveError extends BaseError<ReviewAlreadyActiveErrorData> {
    override readonly code = "Workflows/Review/AlreadyActive" as const;

    public constructor(data: ReviewAlreadyActiveErrorData) {
        super({
            message: `Revision "${data.targetRevisionId}" already has an active review.`,
            data
        });
    }
}

export interface ReviewWorkflowNotFoundErrorData {
    // The namespace (model) no workflow binds.
    model: string;
}

/*
 * No workflow binds the namespace. The admin raises it when the namespace's app has no workflow for
 * it; the API returns it when a review is requested on such a namespace.
 */
export class ReviewWorkflowNotFoundError extends BaseError<ReviewWorkflowNotFoundErrorData> {
    override readonly code = "Workflows/Review/WorkflowNotFound" as const;

    public constructor(data: ReviewWorkflowNotFoundErrorData) {
        super({ message: `No workflow is bound to the model "${data.model}".`, data });
    }
}

export interface ReviewTargetSyncErrorData {
    // The review as saved; the save is not rolled back (R16).
    review: unknown;
    cause: {
        code?: string;
    };
}

// The review was saved, but writing it to its content failed (R266).
export class ReviewTargetSyncError extends BaseError<ReviewTargetSyncErrorData> {
    override readonly code = "Workflows/Review/TargetSync" as const;

    public constructor(data: ReviewTargetSyncErrorData) {
        super({ message: "The review was saved, but updating its content failed.", data });
    }
}

// Trashing or deleting content with a review in progress is refused (D134, R73).
export class ReviewActiveOnTrashError extends BaseError<ActiveReviewOnTrashData> {
    override readonly code = "Workflows/Review/ActiveReviewOnTrash" as const;

    public constructor(data: ActiveReviewOnTrashData) {
        super({
            message:
                data.action === "trash"
                    ? "This content has a review in progress. Trashing it cancels the review."
                    : "This content has a review in progress. Deleting it cancels the review.",
            data
        });
    }
}
