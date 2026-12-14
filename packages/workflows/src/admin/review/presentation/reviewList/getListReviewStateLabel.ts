import { ReviewState } from "~/shared/review/ReviewState.js";

const LABELS: Record<ReviewState, string> = {
    [ReviewState.InProgress]: "In progress",
    [ReviewState.Approved]: "Approved",
    [ReviewState.Rejected]: "Rejected",
    [ReviewState.Cancelled]: "Cancelled",
    [ReviewState.Overridden]: "Force published"
};

export const getListReviewStateLabel = (state: ReviewState): string => {
    return LABELS[state];
};
