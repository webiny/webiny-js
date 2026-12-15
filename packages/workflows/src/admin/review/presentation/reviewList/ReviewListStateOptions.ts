import { ReviewListFilter } from "~/shared/review/ReviewListFilter.js";
import type { ReviewListStateVm } from "./abstractions.js";
import type { ReviewListEmptyVm } from "./abstractions.js";
import { REVIEW_LIST_STATES } from "./reviewListStates.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";
import { ReviewListRoute } from "~/admin/review/presentation/reviewList/ReviewListRoute.js";

export interface ReviewListEmptyParams {
    scope: ReviewListScope;
    state: ReviewListState;
    // A title search or a content type narrows the list.
    hasFilters: boolean;
    hasTeams: boolean;
    showContentType: boolean;
    // The app the list shows, e.g. "CMS"; the no-team text names it (B17). `null` for every app.
    appLabel: string | null;
}

export class ReviewListStateOptions {
    private static readonly POOL_REASON = "Team pool only holds open reviews.";

    private static readonly POOL_FAILED_REASON =
        "Team pool only holds steps waiting for a person, never failed ones.";

    private static readonly FAILED_REASON =
        "Failed steps are AI or automation steps, which no person owns.";

    private static readonly SCOPE_EMPTY: Record<ReviewListScope, ReviewListEmptyVm> = {
        assignedToMe: {
            title: "Nothing assigned to you",
            description: "Steps you own and are reviewing appear here."
        },
        pool: {
            title: "Your team pools are empty",
            description: "Steps waiting for someone in your teams to start them appear here."
        },
        teamInReview: {
            title: "Nobody in your teams is reviewing",
            description: "Steps that a teammate is reviewing appear here."
        },
        myRequests: {
            title: "You haven’t requested any reviews",
            description: "Request a review from the review bar in the content editor."
        },
        all: {
            title: "No reviews yet",
            description: "Reviews you can act on or follow appear here."
        }
    };

    private static readonly FAILED_EMPTY: ReviewListEmptyVm = {
        title: "No failed steps",
        description: "AI and automation steps that hit a technical error appear here."
    };

    private static readonly FILTERED_EMPTY_TITLE = "No reviews match these filters";

    private static readonly FILTERED_EMPTY: ReviewListEmptyVm = {
        title: ReviewListStateOptions.FILTERED_EMPTY_TITLE,
        description: "Try another title or state, or clear the filters."
    };

    private static readonly FILTERED_EMPTY_WITH_CONTENT_TYPE: ReviewListEmptyVm = {
        title: ReviewListStateOptions.FILTERED_EMPTY_TITLE,
        description: "Try another title, content model or state, or clear the filters."
    };

    private static readonly NO_TEAM_EMPTY_TITLE = "You’re not in a reviewing team";

    // Every state, the ones empty by definition for this scope disabled with their reason (B2 design 1, B8).
    static states(scope: ReviewListScope): ReviewListStateVm[] {
        return REVIEW_LIST_STATES.map(option => {
            return {
                value: option.value,
                label: option.label,
                disabled: ReviewListFilter.from(scope, option.value).isEmpty(),
                disabledReason: ReviewListStateOptions.disabledReason(scope, option.value)
            };
        });
    }

    /*
     * Why a state is disabled for a scope (B8): the tooltip of a pair that is empty by definition
     * (`ReviewListFilter.isEmpty()`), `null` for every pair that can list something.
     */
    static disabledReason(scope: ReviewListScope, state: ReviewListState): string | null {
        if (!ReviewListFilter.from(scope, state).isEmpty()) {
            return null;
        }
        if (scope === "pool") {
            if (state === "failed") {
                return ReviewListStateOptions.POOL_FAILED_REASON;
            }
            return ReviewListStateOptions.POOL_REASON;
        }
        return ReviewListStateOptions.FAILED_REASON;
    }

    /*
     * Empty-state copy of README 8, QBZ-72, QBZ-73, B2 design 1 and B17: a scope's own text at state In
     * review or All, the failed-steps text at state Failed, the filtered text otherwise. A viewer with
     * no teams gets the no-team text on the two team scopes; the client cannot tell which teams review
     * content, so a member of only non-reviewing teams still sees the normal text.
     */
    static emptyState(params: ReviewListEmptyParams): ReviewListEmptyVm {
        const { scope, state } = params;
        if (ReviewListRoute.isFiltered(params.hasFilters, state)) {
            if (params.showContentType) {
                return ReviewListStateOptions.FILTERED_EMPTY_WITH_CONTENT_TYPE;
            }
            return ReviewListStateOptions.FILTERED_EMPTY;
        }
        if (state === "failed") {
            return ReviewListStateOptions.FAILED_EMPTY;
        }
        if (!params.hasTeams && (scope === "pool" || scope === "teamInReview")) {
            return ReviewListStateOptions.getNoTeamEmpty(params.appLabel);
        }
        return ReviewListStateOptions.SCOPE_EMPTY[scope];
    }

    // Without an app label (the dashboard widgets list every app, D1) the text names no app.
    private static getNoTeamEmpty(appLabel: string | null): ReviewListEmptyVm {
        if (!appLabel) {
            return {
                title: ReviewListStateOptions.NO_TEAM_EMPTY_TITLE,
                description: "Ask a workflow manager to add you to a team that reviews content."
            };
        }
        return {
            title: ReviewListStateOptions.NO_TEAM_EMPTY_TITLE,
            description: `Ask a workflow manager to add you to a team that reviews ${appLabel} content.`
        };
    }
}
