// Where the listed reviews are; applies to every scope (B2 design 1).
export type ReviewListState =
    | "all"
    | "inReview"
    | "failed"
    | "approved"
    | "rejected"
    | "overridden";
