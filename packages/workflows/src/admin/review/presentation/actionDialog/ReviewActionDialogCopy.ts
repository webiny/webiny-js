import type { Review } from "~/admin/review/domain/types.js";
import type { ReviewStep } from "~/admin/review/domain/types.js";
import { TargetReviewStep } from "~/admin/review/presentation/targetReview/TargetReviewStep.js";
import type { ReviewActionKind } from "./ReviewActionKind.js";
import type { ReviewActionDialogContext } from "./ReviewActionDialogContext.js";
import type { ActionDialogConfirmVariant } from "./ActionDialogConfirmVariant.js";
import type { TargetReviewActionIcon } from "../targetReview/abstractions.js";
import { REJECT_COMMENT_MIN_LENGTH } from "~/shared/review/constants.js";
import { ReviewTime } from "~/admin/review/presentation/time/ReviewTime.js";
import { ReviewState } from "~/shared/review/ReviewState.js";

export interface ActionDialogCopyParams {
    kind: ReviewActionKind;
    review: Review;
    stepId: string | null;
    comment: string;
    context: ReviewActionDialogContext;
    // Set after the first edit of the comment; the reject hint turns into an error only then.
    touched: boolean;
}

export interface ActionDialogCopy {
    title: string;
    // The line under the title, `null` for none.
    description: string | null;
    body: string;
    showComment: boolean;
    commentLabel: string;
    // The hint beside the comment label, `null` for none.
    commentDescription: string | null;
    commentRequired: boolean;
    commentPlaceholder: string;
    commentNote: string | null;
    commentCounter: string | null;
    commentError: string | null;
    showNotify: boolean;
    notifyLabel: string | null;
    confirmLabel: string;
    // Cancel review ends work for good, so its confirm is red; Reject stays primary (DS 2.0).
    confirmVariant: ActionDialogConfirmVariant;
    confirmIcon: TargetReviewActionIcon | null;
    cancelLabel: string;
    canSubmit: boolean;
}

export class ReviewActionDialogCopy {
    private static readonly RESTART_NOTE = "Restarting runs the step again from the start.";

    // The design copy of the six dialogs (README 6, QBZ-5, QBZ-31, QBZ-50, QBZ-51, design 4c). Pure.
    static of(params: ActionDialogCopyParams): ActionDialogCopy {
        const { kind, review, stepId, comment, context, touched } = params;
        const step = review.steps.find(item => item.id === stepId);
        const stepTitle = step ? step.title : "";
        const base: ActionDialogCopy = {
            title: "",
            description: null,
            body: "",
            showComment: false,
            commentLabel: "",
            commentDescription: null,
            commentRequired: false,
            commentPlaceholder: "",
            commentNote: null,
            commentCounter: null,
            commentError: null,
            showNotify: false,
            notifyLabel: null,
            confirmLabel: "",
            confirmVariant: "primary",
            confirmIcon: null,
            cancelLabel: "Cancel",
            canSubmit: true
        };

        if (kind === "start") {
            let body = "You become the owner of this step and it leaves the team pool.";
            if (context === "list") {
                body = `You become the owner of this step on “${review.title}” and it leaves the team pool.`;
            }
            return {
                ...base,
                title: `Start “${stepTitle}”?`,
                body,
                confirmLabel: "Start"
            };
        }

        if (kind === "takeOver") {
            const owner = step ? TargetReviewStep.ownerLabel(step) : "";
            const firstName = owner.split(" ")[0];
            const ownerIsPerson =
                step !== undefined && step.owner !== null && step.owner.type === "user";
            let notifyLabel: string | null = null;
            if (ownerIsPerson) {
                notifyLabel = `Notify ${owner} that you took over`;
            }
            let body = `${owner} is reviewing “${stepTitle}”. If you take over, you become the owner and ${firstName} no longer reviews it.`;
            if (context === "list") {
                body = `${owner} is reviewing “${stepTitle}” on “${review.title}”. If you take over, you become the owner.`;
            }
            return {
                ...base,
                title: "Take over this step?",
                body,
                showNotify: ownerIsPerson,
                notifyLabel,
                confirmLabel: "Take over"
            };
        }

        if (kind === "approve") {
            return {
                ...base,
                title: `Approve “${stepTitle}”?`,
                description: "The review moves on to the next step.",
                showComment: true,
                commentLabel: "Comment",
                commentDescription: "(optional)",
                commentPlaceholder: "Anything the author should know",
                confirmLabel: "Approve",
                confirmIcon: "check"
            };
        }

        if (kind === "reject") {
            const length = comment.trim().length;
            const tooShort = length < REJECT_COMMENT_MIN_LENGTH;
            let commentError: string | null = null;
            if (touched && tooShort) {
                commentError = `Use at least ${REJECT_COMMENT_MIN_LENGTH} characters.`;
            }
            return {
                ...base,
                title: `Reject “${stepTitle}”?`,
                body: "Rejection is final for this revision. The author creates a new revision to fix it and requests a new review.",
                showComment: true,
                commentLabel: "Reason",
                commentRequired: true,
                commentError,
                commentCounter: `${length} / ${REJECT_COMMENT_MIN_LENGTH} min.`,
                confirmLabel: "Reject",
                canSubmit: !tooShort
            };
        }

        if (kind === "cancel") {
            return {
                ...base,
                title: "Cancel this review?",
                body: ReviewActionDialogCopy.cancelBody(review),
                confirmLabel: "Cancel review",
                confirmVariant: "destructive",
                cancelLabel: "Keep review"
            };
        }

        if (kind === "restart") {
            return {
                ...base,
                title: `Restart “${stepTitle}”?`,
                body: ReviewActionDialogCopy.restartBody(step),
                confirmLabel: "Restart"
            };
        }

        // "reassign" has its own presenter (Task 16) and never reaches this table.
        return base;
    }

    /*
     * The body of the cancel dialog (QBZ-51): it names the review, with the design's suffix when the
     * current step is running and will be stopped (design 4c, frame 23). Pure.
     */
    static cancelBody(review: Review): string {
        const body = `Review progress on “${review.title}” is lost and editing is unlocked for the requester.`;
        const current = review.steps.find(step => step.id === review.currentStepId);
        if (current && TargetReviewStep.isRunning(current)) {
            return `${body} ${current.title} is running and will be stopped.`;
        }
        return body;
    }

    /*
     * The body of the restart dialog (R266, R264): the end of the last attempt (the step's
     * `finishedOn`) and the reason (the step's `comment`) when they are known. Four texts, from the
     * design's editor text down to the one derived string of 8b. Pure.
     */
    static restartBody(step: ReviewStep | undefined): string {
        let reason = "";
        let failedAt = "";
        if (step && step.comment !== null) {
            reason = step.comment.trim();
            // Server reasons end with a period of their own; the template adds the sentence break.
            if (reason.endsWith(".")) {
                reason = reason.slice(0, -1);
            }
        }
        if (step && step.finishedOn !== null) {
            const finishedOn = new Date(step.finishedOn);
            // An unparsable end time is treated like a missing one.
            if (!Number.isNaN(finishedOn.getTime())) {
                failedAt = ReviewTime.timeOfDay(finishedOn);
            }
        }

        if (failedAt !== "" && reason !== "") {
            return `Last attempt failed at ${failedAt}: ${reason}. ${ReviewActionDialogCopy.RESTART_NOTE}`;
        }
        if (reason !== "") {
            return `Last attempt failed: ${reason}. ${ReviewActionDialogCopy.RESTART_NOTE}`;
        }
        if (failedAt !== "") {
            return `Last attempt failed at ${failedAt}. ${ReviewActionDialogCopy.RESTART_NOTE}`;
        }
        return `Last attempt failed. ${ReviewActionDialogCopy.RESTART_NOTE}`;
    }

    /*
     * The title of the step that is next after an approval, from the review the approval returned:
     * its current step, or `null` when that was the last step (QBZ-93: "Next: {step}." or "All steps
     * approved."). Pure.
     */
    static nextStepTitle(review: Review): string | null {
        if (review.state === ReviewState.Approved || review.currentStepId === null) {
            return null;
        }
        const next = review.steps.find(step => step.id === review.currentStepId);
        if (!next) {
            return null;
        }
        return next.title;
    }
}
