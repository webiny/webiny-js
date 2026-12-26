export const StepState = {
    Pending: "pending",
    Awaiting: "awaiting",
    InReview: "inReview",
    Approved: "approved",
    Rejected: "rejected",
    Failed: "failed",
    Overridden: "overridden"
} as const;

export type StepState = (typeof StepState)[keyof typeof StepState];
