import { ReviewListFilter } from "~/shared/review/ReviewListFilter.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";

const POOL_REASON = "Team pool only holds open reviews.";
const POOL_FAILED_REASON = "Team pool only holds steps waiting for a person, never failed ones.";
const FAILED_REASON = "Failed steps are AI or automation steps, which no person owns.";

/*
 * Why a state is disabled for a scope (B8): the tooltip of a pair that is empty by definition
 * (`ReviewListFilter.isEmpty()`), `null` for every pair that can list something.
 */
export const getDisabledReviewListStateReason = (
    scope: ReviewListScope,
    state: ReviewListState
): string | null => {
    if (!ReviewListFilter.from(scope, state).isEmpty()) {
        return null;
    }
    if (scope === "pool") {
        if (state === "failed") {
            return POOL_FAILED_REASON;
        }
        return POOL_REASON;
    }
    return FAILED_REASON;
};
