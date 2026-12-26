import type { ReviewListSortField } from "./abstractions.js";

export const REVIEW_LIST_SORT_COLUMNS: Record<ReviewListSortField, string> = {
    title: "title",
    lastChangedOn: "lastChange"
};
