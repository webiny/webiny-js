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
    hasFilters: boolean;
    hasTeams: boolean;
    showContentType: boolean;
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
