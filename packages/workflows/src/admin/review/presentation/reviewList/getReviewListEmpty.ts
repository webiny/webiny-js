import type { ReviewListScope } from "~/admin/review/domain/ReviewListScope.js";
import type { ReviewListState } from "~/admin/review/domain/ReviewListState.js";
import type { ReviewListEmptyVm } from "./abstractions.js";
import { isFilteredReviewList } from "./isFilteredReviewList.js";

const SCOPE_EMPTY: Record<ReviewListScope, ReviewListEmptyVm> = {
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

const FAILED_EMPTY: ReviewListEmptyVm = {
    title: "No failed steps",
    description: "AI and automation steps that hit a technical error appear here."
};

const FILTERED_EMPTY_TITLE = "No reviews match these filters";

const FILTERED_EMPTY: ReviewListEmptyVm = {
    title: FILTERED_EMPTY_TITLE,
    description: "Try another title or state, or clear the filters."
};

const FILTERED_EMPTY_WITH_CONTENT_TYPE: ReviewListEmptyVm = {
    title: FILTERED_EMPTY_TITLE,
    description: "Try another title, content model or state, or clear the filters."
};

const NO_TEAM_EMPTY_TITLE = "You’re not in a reviewing team";

// Without an app label (the dashboard widgets list every app, D1) the text names no app.
const getNoTeamEmpty = (appLabel: string | null): ReviewListEmptyVm => {
    if (!appLabel) {
        return {
            title: NO_TEAM_EMPTY_TITLE,
            description: "Ask a workflow manager to add you to a team that reviews content."
        };
    }
    return {
        title: NO_TEAM_EMPTY_TITLE,
        description: `Ask a workflow manager to add you to a team that reviews ${appLabel} content.`
    };
};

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

/*
 * Empty-state copy of README 8, QBZ-72, QBZ-73, B2 design 1 and B17: a scope's own text at state In
 * review or All, the failed-steps text at state Failed, the filtered text otherwise. A viewer with
 * no teams gets the no-team text on the two team scopes; the client cannot tell which teams review
 * content, so a member of only non-reviewing teams still sees the normal text.
 */
export const getReviewListEmpty = (params: ReviewListEmptyParams): ReviewListEmptyVm => {
    const { scope, state } = params;
    if (isFilteredReviewList(params.hasFilters, state)) {
        if (params.showContentType) {
            return FILTERED_EMPTY_WITH_CONTENT_TYPE;
        }
        return FILTERED_EMPTY;
    }
    if (state === "failed") {
        return FAILED_EMPTY;
    }
    if (!params.hasTeams && (scope === "pool" || scope === "teamInReview")) {
        return getNoTeamEmpty(params.appLabel);
    }
    return SCOPE_EMPTY[scope];
};
