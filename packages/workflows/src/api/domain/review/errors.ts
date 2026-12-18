import { BaseError } from "@webiny/feature/api";
import type { PersistenceErrorSource } from "../PersistenceErrorSource.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";
import type { ReviewData } from "./types.js";
import type { ActorType } from "~/shared/review/ActorType.js";
import type { ReviewActiveOnTrashAction } from "~/shared/review/ReviewActiveOnTrashAction.js";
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
import type { ReviewState } from "~/shared/review/ReviewState.js";

export class ReviewNotFoundError extends BaseError<ReviewNotFoundErrorData> {
    override readonly code = ReviewErrorCode.NotFound;

    constructor(data: ReviewNotFoundErrorData) {
        super({ message: `Review "${data.id}" was not found.`, data });
    }
}

export class ReviewPersistenceError extends PersistenceError {
    override readonly code = "Workflows/Review/PersistenceError" as const;

    constructor(error: unknown) {
        super("The review could not be read or saved.", error);
    }
}

export class ReviewValidationError extends BaseError {
    override readonly code = ReviewErrorCode.Validation;

    constructor(message: string) {
        super({ message });
    }
}

export class ReviewInvalidStateError extends BaseError<ReviewInvalidStateErrorData> {
    override readonly code = ReviewErrorCode.InvalidState;

    constructor(data: ReviewInvalidStateErrorData) {
        super({
            message: `Cannot ${data.transition} review "${data.reviewId}": the review is "${data.reviewState}" and the current step is "${data.stepState ?? "none"}".`,
            data
        });
    }
}

export class ReviewStepNotCurrentError extends BaseError<ReviewStepNotCurrentErrorData> {
    override readonly code = ReviewErrorCode.StepNotCurrent;

    constructor(data: ReviewStepNotCurrentErrorData) {
        super({
            message: `Step "${data.stepId}" is not the current step of review "${data.reviewId}". Reload the review.`,
            data
        });
    }
}

export class ReviewStepRunNotFoundError extends BaseError<ReviewStepRunNotFoundErrorData> {
    override readonly code = ReviewErrorCode.StepRunNotFound;

    constructor(data: ReviewStepRunNotFoundErrorData) {
        super({
            message: `Step "${data.stepId}" of review "${data.reviewId}" has no run with task "${data.taskId}".`,
            data
        });
    }
}

export interface ReviewActorNotUserErrorData extends ReviewStepErrorData {
    actorType: ActorType;
}

export class ReviewActorNotUserError extends BaseError<ReviewActorNotUserErrorData> {
    override readonly code = "Workflows/Review/ActorNotUser" as const;

    constructor(data: ReviewActorNotUserErrorData) {
        super({ message: "Only users can start or take over a step.", data });
    }
}

export class ReviewRequesterCannotReviewError extends BaseError<ReviewStepErrorData> {
    override readonly code = "Workflows/Review/RequesterCannotReview" as const;

    constructor(data: ReviewStepErrorData) {
        super({ message: "The requester cannot review their own content.", data });
    }
}

export class ReviewNotCandidateError extends BaseError<ReviewStepErrorData> {
    override readonly code = "Workflows/Review/NotCandidate" as const;

    constructor(data: ReviewStepErrorData) {
        super({ message: "Only members of the step's teams can review this step.", data });
    }
}

export class ReviewAlreadyOwnerError extends BaseError<ReviewStepErrorData> {
    override readonly code = ReviewErrorCode.AlreadyOwner;

    constructor(data: ReviewStepErrorData) {
        super({ message: "You already hold this step.", data });
    }
}

export class ReviewNotOwnerError extends BaseError<ReviewStepErrorData> {
    override readonly code = ReviewErrorCode.NotOwner;

    constructor(data: ReviewStepErrorData) {
        super({ message: "Only the step owner can approve or reject it.", data });
    }
}

export interface ReviewStepNotTakeableErrorData extends ReviewStepErrorData {
    ownerType: ActorType | null;
}

export class ReviewStepNotTakeableError extends BaseError<ReviewStepNotTakeableErrorData> {
    override readonly code = ReviewErrorCode.StepNotTakeable;

    constructor(data: ReviewStepNotTakeableErrorData) {
        super({ message: "AI and automation steps cannot be taken over.", data });
    }
}

export interface ReviewStepNotReassignableErrorData extends ReviewStepErrorData {
    ownerType: ActorType | null;
}

export class ReviewStepNotReassignableError extends BaseError<ReviewStepNotReassignableErrorData> {
    override readonly code = ReviewErrorCode.StepNotReassignable;

    constructor(data: ReviewStepNotReassignableErrorData) {
        super({ message: "AI and automation steps cannot be reassigned.", data });
    }
}

export class ReviewReassignTargetInvalidError extends BaseError<ReviewReassignTargetInvalidErrorData> {
    override readonly code = ReviewErrorCode.ReassignTargetInvalid;

    constructor(data: ReviewReassignTargetInvalidErrorData) {
        super({ message: `This user cannot review this step: ${data.reason}`, data });
    }
}

export class ReviewAlreadyActiveError extends BaseError<ReviewAlreadyActiveErrorData> {
    override readonly code = ReviewErrorCode.AlreadyActive;

    constructor(data: ReviewAlreadyActiveErrorData) {
        super({
            message: `Revision "${data.targetRevisionId}" already has an active review.`,
            data
        });
    }
}

export class ReviewWorkflowNotFoundError extends BaseError<ReviewWorkflowNotFoundErrorData> {
    override readonly code = ReviewErrorCode.WorkflowNotFound;

    constructor(data: ReviewWorkflowNotFoundErrorData) {
        super({ message: `No workflow is bound to the model "${data.model}".`, data });
    }
}

export interface ReviewTargetRevisionNotFoundErrorData {
    model: string;
    targetRevisionId: string;
}

export interface ReviewTargetIdNotFoundErrorData {
    model: string;
    targetId: string;
}

export type ReviewTargetNotFoundErrorData =
    | ReviewTargetRevisionNotFoundErrorData
    | ReviewTargetIdNotFoundErrorData;

export class ReviewTargetNotFoundError extends BaseError<ReviewTargetNotFoundErrorData> {
    override readonly code = "Workflows/Review/TargetNotFound" as const;

    constructor(data: ReviewTargetNotFoundErrorData) {
        super(ReviewTargetNotFoundError.params(data));
    }

    private static params(data: ReviewTargetNotFoundErrorData) {
        if ("targetRevisionId" in data) {
            return {
                message: `Content "${data.targetRevisionId}" of the model "${data.model}" was not found.`,
                data
            };
        }
        return {
            message: `Content "${data.targetId}" of the model "${data.model}" was not found.`,
            data
        };
    }
}

export interface ReviewTargetSyncErrorCause {
    code?: string;
}

export interface ReviewTargetSyncErrorData {
    review: ReviewData;
    cause: ReviewTargetSyncErrorCause;
}

export interface ReviewTargetSyncErrorParams {
    review: ReviewData;
    error: PersistenceErrorSource;
}

export class ReviewTargetSyncError extends BaseError<ReviewTargetSyncErrorData> {
    override readonly code = ReviewErrorCode.TargetSync;
    declare public readonly source: PersistenceErrorSource;

    constructor(params: ReviewTargetSyncErrorParams) {
        super({
            message: "The review was saved, but updating its content failed.",
            data: { review: params.review, cause: { code: params.error.code } }
        });
        const source = PersistenceError.sourceOf(params.error);
        Object.defineProperty(this, "source", { value: source, enumerable: false });
    }
}

export type ReviewTargetLockedAction = "update" | "move";

export interface ReviewTargetLockedErrorData {
    reviewId: string;
    model: string;
    targetRevisionId: string;
    reviewState: ReviewState;
    action: ReviewTargetLockedAction;
}

export class ReviewTargetLockedError extends BaseError<ReviewTargetLockedErrorData> {
    override readonly code = "Workflows/Review/TargetLocked" as const;

    constructor(data: ReviewTargetLockedErrorData) {
        let message = `This content cannot be changed while its review is active (review state "${data.reviewState}"). Create a new revision to make changes.`;
        if (data.action === "move") {
            message =
                "This content cannot be moved to another folder while its review is in progress.";
        }
        super({ message, data });
    }
}

export interface ReviewPublishBlockedErrorData {
    model: string;
    targetRevisionId: string;
    workflowId: string;
    reviewState: ReviewState | null;
}

export class ReviewPublishBlockedError extends BaseError<ReviewPublishBlockedErrorData> {
    override readonly code = "Workflows/Review/PublishBlocked" as const;

    constructor(data: ReviewPublishBlockedErrorData) {
        let message =
            "This content can only be published after its review is approved. Request a review first.";
        if (data.reviewState) {
            message = `This content can only be published after its review is approved. The review is "${data.reviewState}".`;
        }
        super({ message, data });
    }
}

export class ReviewActiveOnTrashError extends BaseError<ReviewActiveOnTrashErrorData> {
    override readonly code = ReviewErrorCode.ActiveReviewOnTrash;

    public static readonly CANCEL_REASON_TRASHED = "content trashed";
    public static readonly CANCEL_REASON_DELETED = "content deleted";

    static cancelReasonFor(action: ReviewActiveOnTrashAction): string {
        if (action === "trash") {
            return ReviewActiveOnTrashError.CANCEL_REASON_TRASHED;
        }
        return ReviewActiveOnTrashError.CANCEL_REASON_DELETED;
    }

    constructor(data: ReviewActiveOnTrashErrorData) {
        let message = "This content has a review in progress. Deleting it cancels the review.";
        if (data.action === "trash") {
            message = "This content has a review in progress. Trashing it cancels the review.";
        }
        super({ message, data });
    }
}

export class ReviewTargetEditorError extends BaseError {
    override readonly code = "Workflows/ReviewTarget/EditorError" as const;

    constructor(message: string) {
        super({ message });
    }
}
