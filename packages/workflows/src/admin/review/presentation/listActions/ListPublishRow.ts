import type { ReviewState } from "~/shared/review/ReviewState.js";

export interface ListPublishRow {
    reviewState: ReviewState | null;
    isPublished: boolean;
    isUnpublished: boolean;
}
