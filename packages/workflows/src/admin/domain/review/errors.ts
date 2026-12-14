import { BaseError } from "@webiny/feature/admin";
import type { ReviewTarget } from "~/admin/review/domain/types.js";
import { ReviewErrorCode } from "~/shared/review/errors.js";
import type { ReviewActiveOnTrashErrorData } from "~/shared/review/errors.js";
import type { ReviewAlreadyActiveErrorData } from "~/shared/review/errors.js";
import type { ReviewInvalidStateErrorData } from "~/shared/review/errors.js";
import type { ReviewNotFoundErrorData } from "~/shared/review/errors.js";
import type { ReviewReassignTargetInvalidErrorData } from "~/shared/review/errors.js";
import type { ReviewStepErrorData } from "~/shared/review/errors.js";
import type { ReviewStepNotCurrentErrorData } from "~/shared/review/errors.js";
import type { ReviewStepRunNotFoundErrorData } from "~/shared/review/errors.js";
import type { ReviewWorkflowNotFoundErrorData } from "~/shared/review/errors.js";

/*
 * Review errors, with the same codes and data as the API's review errors. An error the API
 * returns arrives as a `DomainError` with one of these codes: the classes describe its type, and
 * `error.is(code)` recognizes it. The admin raises an error itself as an instance of its class.
 */

export class ReviewNotFoundError extends BaseError<ReviewNotFoundErrorData> {
    override readonly code = ReviewErrorCode.NotFound;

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
    override readonly code = ReviewErrorCode.Validation;

    public constructor(message: string) {
        super({ message });
    }
}

export class ReviewInvalidStateError extends BaseError<ReviewInvalidStateErrorData> {
    override readonly code = ReviewErrorCode.InvalidState;

    public constructor(data: ReviewInvalidStateErrorData) {
        super({
            message: `Cannot ${data.transition} review "${data.reviewId}": the review is "${data.reviewState}" and the current step is "${data.stepState ?? "none"}".`,
            data
        });
    }
}

// The caller acted on a step that is no longer (or not yet) the current step (R17).
export class ReviewStepNotCurrentError extends BaseError<ReviewStepNotCurrentErrorData> {
    override readonly code = ReviewErrorCode.StepNotCurrent;

    public constructor(data: ReviewStepNotCurrentErrorData) {
        super({
            message: `Step "${data.stepId}" is not the current step of review "${data.reviewId}". Reload the review.`,
            data
        });
    }
}

// The step has no run with this task id (R257): the task id is not one of the step's runs.
export class ReviewStepRunNotFoundError extends BaseError<ReviewStepRunNotFoundErrorData> {
    override readonly code = ReviewErrorCode.StepRunNotFound;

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

export class ReviewAlreadyOwnerError extends BaseError<ReviewStepErrorData> {
    override readonly code = ReviewErrorCode.AlreadyOwner;

    public constructor(data: ReviewStepErrorData) {
        super({ message: "You already hold this step.", data });
    }
}

export class ReviewNotOwnerError extends BaseError<ReviewStepErrorData> {
    override readonly code = ReviewErrorCode.NotOwner;

    public constructor(data: ReviewStepErrorData) {
        super({ message: "Only the step owner can approve or reject it.", data });
    }
}

export interface ReviewStepOwnerTypeErrorData extends ReviewStepErrorData {
    ownerType: string | null;
}

export class ReviewStepNotTakeableError extends BaseError<ReviewStepOwnerTypeErrorData> {
    override readonly code = ReviewErrorCode.StepNotTakeable;

    public constructor(data: ReviewStepOwnerTypeErrorData) {
        super({ message: "AI and automation steps cannot be taken over.", data });
    }
}

export class ReviewStepNotReassignableError extends BaseError<ReviewStepOwnerTypeErrorData> {
    override readonly code = ReviewErrorCode.StepNotReassignable;

    public constructor(data: ReviewStepOwnerTypeErrorData) {
        super({ message: "AI and automation steps cannot be reassigned.", data });
    }
}

export class ReviewReassignTargetInvalidError extends BaseError<ReviewReassignTargetInvalidErrorData> {
    override readonly code = ReviewErrorCode.ReassignTargetInvalid;

    public constructor(data: ReviewReassignTargetInvalidErrorData) {
        super({ message: `This user cannot review this step: ${data.reason}`, data });
    }
}

export class ReviewAlreadyActiveError extends BaseError<ReviewAlreadyActiveErrorData> {
    override readonly code = ReviewErrorCode.AlreadyActive;

    public constructor(data: ReviewAlreadyActiveErrorData) {
        super({
            message: `Revision "${data.targetRevisionId}" already has an active review.`,
            data
        });
    }
}

/*
 * No workflow binds the namespace. The admin raises it when the namespace's app has no workflow for
 * it; the API returns it when a review is requested on such a namespace.
 */
export class ReviewWorkflowNotFoundError extends BaseError<ReviewWorkflowNotFoundErrorData> {
    override readonly code = ReviewErrorCode.WorkflowNotFound;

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
    override readonly code = ReviewErrorCode.TargetSync;

    public constructor(data: ReviewTargetSyncErrorData) {
        super({ message: "The review was saved, but updating its content failed.", data });
    }
}

// Trashing or deleting content with a review in progress is refused (D134, R73).
export class ReviewActiveOnTrashError extends BaseError<ReviewActiveOnTrashErrorData> {
    override readonly code = ReviewErrorCode.ActiveReviewOnTrash;

    public constructor(data: ReviewActiveOnTrashErrorData) {
        super({
            message:
                data.action === "trash"
                    ? "This content has a review in progress. Trashing it cancels the review."
                    : "This content has a review in progress. Deleting it cancels the review.",
            data
        });
    }
}
