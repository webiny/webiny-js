import { REVIEW_LIST_SCOPES } from "./reviewListScopes.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import { REVIEW_LIST_STATES } from "./reviewListStates.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";
import { ReviewListFilter } from "~/shared/review/ReviewListFilter.js";
import type { ReviewListRouteParams } from "./abstractions.js";

export interface ResolvedReviewListRoute {
    scope: ReviewListScope;
    state: ReviewListState;
}

export class ReviewListRoute {
    static parseScope(value: string | null | undefined): ReviewListScope | null {
        const scope = REVIEW_LIST_SCOPES.find(item => item.value === value);
        if (!scope) {
            return null;
        }
        return scope.value;
    }

    static parseState(value: string | null | undefined): ReviewListState | null {
        const state = REVIEW_LIST_STATES.find(item => item.value === value);
        if (!state) {
            return null;
        }
        return state.value;
    }

    static defaultState(scope: ReviewListScope): ReviewListState {
        if (scope === "myRequests" || scope === "all") {
            return "all";
        }
        return "inReview";
    }

    static resolve(params: ReviewListRouteParams): ResolvedReviewListRoute {
        const scope: ReviewListScope = params.scope ?? "assignedToMe";
        let state = params.state ?? ReviewListRoute.defaultState(scope);
        if (ReviewListFilter.from(scope, state).isEmpty()) {
            state = ReviewListRoute.defaultState(scope);
        }
        return { scope, state };
    }

    static isFiltered(hasFilters: boolean, state: ReviewListState): boolean {
        return hasFilters || state === "approved" || state === "rejected" || state === "overridden";
    }
}
