import type { ReviewListScopeVm } from "./abstractions.js";

export const REVIEW_LIST_SCOPES: ReviewListScopeVm[] = [
    { value: "assignedToMe", label: "Assigned to me" },
    { value: "pool", label: "Team pool" },
    { value: "teamInReview", label: "Team in review" },
    { value: "myRequests", label: "Requested by me" },
    { value: "all", label: "All" }
];
