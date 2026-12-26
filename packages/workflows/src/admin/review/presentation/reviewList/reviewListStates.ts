import type { ReviewListState } from "~/shared/review/ReviewListState.js";

export interface ReviewListStateOption {
    value: ReviewListState;
    label: string;
}

export const REVIEW_LIST_STATES: ReviewListStateOption[] = [
    { value: "all", label: "All" },
    { value: "inReview", label: "In review" },
    { value: "failed", label: "Failed" },
    { value: "approved", label: "Approved" },
    { value: "rejected", label: "Rejected" },
    { value: "overridden", label: "Force published" }
];
