import type { ReviewListRow } from "./types.js";
import type { ReviewWithFlags } from "./types.js";
import { ReviewState } from "~/shared/review/ReviewState.js";

export class ReviewListRows {
    // One list item as an app-neutral row (R206): the namespace stays on the row.
    static fromReview(item: ReviewWithFlags): ReviewListRow {
        const { review, flags } = item;
        const step = review.steps.find(candidate => candidate.id === review.currentStepId);
        return {
            namespace: review.namespace,
            reviewId: review.id,
            targetId: review.targetId,
            targetRevisionId: review.targetRevisionId,
            title: review.title,
            reviewState: review.state,
            stepId: review.currentStepId,
            stepTitle: step ? step.title : null,
            stepColor: step ? step.color : null,
            stepState: review.currentStepState,
            owner: step ? step.owner : null,
            requester: review.createdBy,
            lastChangedOn: review.lastChangedOn,
            contentTypeId: review.targetContext.modelId,
            contentTypeName: review.targetContext.contentTypeName,
            flags
        };
    }

    /*
     * Whether a content row may be selected for an action that review blocks (move, schedule): only an
     * approved or force published review allows it, and so does a row with no review state at all (no
     * workflow, D121).
     */
    static isSelectable(state: ReviewState | null): boolean {
        return state === null || state === ReviewState.Approved || state === ReviewState.Overridden;
    }
}
