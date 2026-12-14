import type { ReviewListScope } from "./ReviewListScope.js";
import type { ReviewListState } from "./ReviewListState.js";
import type { ReviewListSort } from "./ReviewListSort.js";

// A review list's scope and state pair (B2 design 1), with the rules both halves apply to it.
export class ReviewListFilter {
    private constructor(
        private readonly scope: ReviewListScope,
        private readonly state: ReviewListState
    ) {}

    public static from(scope: ReviewListScope, state: ReviewListState): ReviewListFilter {
        return new ReviewListFilter(scope, state);
    }

    /*
     * Whether the pair matches no review by definition (B2 design 1), so a list needs no query and
     * the admin disables the option. The pool holds only awaiting steps, and a failed step (AI or
     * automation) has no user owner.
     */
    public isEmpty(): boolean {
        switch (this.scope) {
            case "pool":
                return (
                    this.state === "failed" ||
                    this.state === "approved" ||
                    this.state === "rejected" ||
                    this.state === "overridden"
                );
            case "assignedToMe":
            case "teamInReview":
                return this.state === "failed";
            case "myRequests":
            case "all":
                return false;
        }
    }

    /*
     * The sort of a list without one (D119, B2 design 1): work waiting to be done, oldest change
     * first (every scope but `myRequests` with state `inReview` or `failed`, and the pool, which
     * lists only waiting reviews at any state); newest first otherwise.
     */
    public defaultSort(): ReviewListSort {
        if (this.scope === "pool") {
            return "lastChangedOn_ASC";
        }
        if (this.scope !== "myRequests" && (this.state === "inReview" || this.state === "failed")) {
            return "lastChangedOn_ASC";
        }
        return "lastChangedOn_DESC";
    }
}
