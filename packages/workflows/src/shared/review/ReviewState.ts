export const ReviewState = {
    InProgress: "inProgress",
    Approved: "approved",
    Rejected: "rejected",
    Cancelled: "cancelled",
    Overridden: "overridden"
} as const;

export type ReviewState = (typeof ReviewState)[keyof typeof ReviewState];
