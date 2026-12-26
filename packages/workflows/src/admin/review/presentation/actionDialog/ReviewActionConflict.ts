import type { Review } from "~/admin/review/domain/types.js";
import { TargetReviewStep } from "~/admin/review/presentation/targetReview/TargetReviewStep.js";
import { ReviewTime } from "~/admin/review/presentation/time/ReviewTime.js";
import type { ReviewActionKind } from "./ReviewActionKind.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";

export interface ConflictMessageParams {
    kind: ReviewActionKind;
    stepId: string | null;
    review: Review | null;
    now: Date;
    listRefreshed: boolean;
}

export interface ConflictMessage {
    title: string;
    message: string;
}

export class ReviewActionConflict {
    private static readonly TITLE = "Someone else acted first";

    private static readonly LIST_REFRESHED = "The list has been refreshed.";

    private static readonly ACTION_NOUNS: Record<ReviewActionKind, string> = {
        start: "start",
        takeOver: "take-over",
        reassign: "reassignment",
        approve: "approval",
        reject: "rejection",
        cancel: "cancellation",
        restart: "restart"
    };

    static message(params: ConflictMessageParams): ConflictMessage {
        const result = ReviewActionConflict.getCauseMessage(params);
        if (!params.listRefreshed) {
            return result;
        }
        return {
            title: result.title,
            message: `${result.message} ${ReviewActionConflict.LIST_REFRESHED}`
        };
    }

    private static getCancellerName(review: Review): string {
        if (!review.cancelledBy) {
            return "Someone";
        }
        const name = review.cancelledBy.displayName.trim();
        if (name === "") {
            return "A user";
        }
        return name;
    }

    private static getCauseMessage(params: ConflictMessageParams): ConflictMessage {
        const { kind, stepId, review, now } = params;
        const noun = ReviewActionConflict.ACTION_NOUNS[kind];

        if (review === null) {
            return {
                title: ReviewActionConflict.TITLE,
                message: `Someone else changed this review, so your ${noun} was not saved.`
            };
        }

        const time = ReviewTime.parse(review.lastChangedOn).formatted(now);

        if (review.state === ReviewState.Cancelled || !review.isActive) {
            return {
                title: ReviewActionConflict.TITLE,
                message: `${ReviewActionConflict.getCancellerName(review)} cancelled this review at ${time}, so your ${noun} was not saved. The revision has no review now.`
            };
        }

        const step = review.steps.find(item => item.id === stepId);
        if (!step) {
            return {
                title: ReviewActionConflict.TITLE,
                message: `Someone else changed this review, so your ${noun} was not saved.`
            };
        }

        const name = TargetReviewStep.of(step).ownerLabel();

        if (kind === "restart" && TargetReviewStep.of(step).isRunning()) {
            return {
                title: ReviewActionConflict.TITLE,
                message: `Someone restarted “${step.title}” at ${time}. It is running again, so your ${noun} was not saved.`
            };
        }

        if (step.state === StepState.Approved) {
            return {
                title: ReviewActionConflict.TITLE,
                message: `${name} approved “${step.title}” at ${time}, so your ${noun} was not saved. The review moved on to the next step.`
            };
        }
        if (step.state === StepState.Rejected) {
            return {
                title: ReviewActionConflict.TITLE,
                message: `${name} rejected “${step.title}” at ${time}, so your ${noun} was not saved. This revision is now rejected.`
            };
        }

        const assignment = step.assignment;
        if (assignment && assignment.source === "reassign") {
            const operator = assignment.by ? assignment.by.displayName : "Someone";
            return {
                title: ReviewActionConflict.TITLE,
                message: `${operator} reassigned “${step.title}” to ${name} at ${time}, so your ${noun} was not saved.`
            };
        }
        if (kind === "start" && step.owner !== null) {
            return {
                title: ReviewActionConflict.TITLE,
                message: `${name} started “${step.title}” at ${time}. You can still take it over.`
            };
        }
        if (assignment && assignment.source === "takeOver") {
            return {
                title: ReviewActionConflict.TITLE,
                message: `${name} took over “${step.title}” at ${time}, so your ${noun} was not saved.`
            };
        }

        return {
            title: ReviewActionConflict.TITLE,
            message: `Someone else changed “${step.title}” at ${time}, so your ${noun} was not saved.`
        };
    }
}
