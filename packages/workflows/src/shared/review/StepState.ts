export const StepState = {
    Pending: "pending",
    Awaiting: "awaiting",
    InReview: "inReview",
    Approved: "approved",
    Rejected: "rejected",
    Failed: "failed",
    Overridden: "overridden"
} as const;

// The value object and the union share one name, as the contract names the union.
export type StepState = (typeof StepState)[keyof typeof StepState];
