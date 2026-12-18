import type { ReviewListRow } from "./types.js";
import type { ReviewWithFlags } from "./types.js";
import { ReviewState } from "~/shared/review/ReviewState.js";

export class ReviewListRows {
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

    static isSelectable(state: ReviewState | null): boolean {
        return state === null || state === ReviewState.Approved || state === ReviewState.Overridden;
    }
}
