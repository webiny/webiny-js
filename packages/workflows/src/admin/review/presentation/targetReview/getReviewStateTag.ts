import type { TargetReviewTag } from "./abstractions.js";
import { REVIEW_STATE_LABELS } from "./reviewStateLabels.js";
import { ReviewState } from "~/shared/review/ReviewState.js";

// The review state tag, shown on a finished review only: an open review shows its step tag instead.
export const getReviewStateTag = (state: ReviewState): TargetReviewTag | null => {
    switch (state) {
        case ReviewState.Approved:
            return { label: REVIEW_STATE_LABELS[state], variant: "success-light" };
        case ReviewState.Rejected:
            return { label: REVIEW_STATE_LABELS[state], variant: "destructive" };
        case ReviewState.Overridden:
            return { label: REVIEW_STATE_LABELS[state], variant: "warning-light" };
        default:
            return null;
    }
};
