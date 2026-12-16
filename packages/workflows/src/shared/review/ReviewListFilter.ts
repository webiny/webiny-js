import type { ReviewListScope } from "./ReviewListScope.js";
import type { ReviewListState } from "./ReviewListState.js";
import type { ReviewListSort } from "./ReviewListSort.js";

export class ReviewListFilter {
    private constructor(
        private readonly scope: ReviewListScope,
        private readonly state: ReviewListState
    ) {}

    public static from(scope: ReviewListScope, state: ReviewListState): ReviewListFilter {
        return new ReviewListFilter(scope, state);
    }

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
