export const ReviewState = {
    InProgress: "inProgress",
    Approved: "approved",
    Rejected: "rejected",
    Cancelled: "cancelled",
    Overridden: "overridden"
} as const;

// The value object and the union share one name, as the contract names the union.
export type ReviewState = (typeof ReviewState)[keyof typeof ReviewState];
