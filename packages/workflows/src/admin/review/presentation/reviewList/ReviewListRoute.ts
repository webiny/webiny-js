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
    // Narrows a string (a route parameter, a control value) to a list scope, or `null`.
    static parseScope(value: string | null | undefined): ReviewListScope | null {
        const scope = REVIEW_LIST_SCOPES.find(item => item.value === value);
        if (!scope) {
            return null;
        }
        return scope.value;
    }

    // Narrows a string (a route parameter, a control value) to a list state, or `null`.
    static parseState(value: string | null | undefined): ReviewListState | null {
        const state = REVIEW_LIST_STATES.find(item => item.value === value);
        if (!state) {
            return null;
        }
        return state.value;
    }

    // In review for the work queues, All for Requested by me and All (B2 design 1).
    static defaultState(scope: ReviewListScope): ReviewListState {
        if (scope === "myRequests" || scope === "all") {
            return "all";
        }
        return "inReview";
    }

    /*
     * The scope and state the list shows for a route. Every scope is open to every viewer (designer
     * answer B7); the server decides what it lists. A missing scope is Assigned to me; a missing state,
     * or one empty by definition for the scope, is the scope's default state.
     */
    static resolve(params: ReviewListRouteParams): ResolvedReviewListRoute {
        const scope: ReviewListScope = params.scope ?? "assignedToMe";
        let state = params.state ?? ReviewListRoute.defaultState(scope);
        if (ReviewListFilter.from(scope, state).isEmpty()) {
            state = ReviewListRoute.defaultState(scope);
        }
        return { scope, state };
    }

    /*
     * Whether the list is narrowed by a filter the viewer can clear: a title search or a content model
     * (`hasFilters`), or the state Approved, Rejected or Force published. The scope's own states (In review, All) and
     * Failed have their own empty copy and are not a filter. The empty state shows the filtered copy
     * and "Clear filters" exactly then.
     */
    static isFiltered(hasFilters: boolean, state: ReviewListState): boolean {
        return hasFilters || state === "approved" || state === "rejected" || state === "overridden";
    }
}
