import { ReviewState } from "~/admin/review/domain/ReviewState.js";
import type { ReviewStateValue } from "~/admin/review/domain/ReviewState.js";

const LABELS: Record<ReviewStateValue, string> = {
    [ReviewState.InProgress]: "In progress",
    [ReviewState.Approved]: "Approved",
    [ReviewState.Rejected]: "Rejected",
    [ReviewState.Cancelled]: "Cancelled",
    [ReviewState.Overridden]: "Force published"
};

export const getListReviewStateLabel = (state: ReviewStateValue): string => {
    return LABELS[state];
};
