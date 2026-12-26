import { AssignmentRecords } from "~/api/domain/assignment/AssignmentRecords.js";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createListedReview } from "~tests/api/__helpers/listedReviews.js";
import { createReadFilter } from "~tests/api/__helpers/listedReviews.js";
import { createListInput } from "~tests/api/__helpers/listedReviews.js";
import { otherReviewer } from "~tests/api/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";
import { ReviewListQuery } from "~/api/domain/review/ReviewListQuery.js";
import { ReviewListFilter } from "~/shared/review/ReviewListFilter.js";
import type { ReviewFact } from "~/api/domain/review/facts.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";

const overridden = createListedReview({
    id: "review-overridden",
    minute: 1,
    state: "overridden",
    stepState: "overridden",
    ownerId: otherReviewer.id,
    stepOwnerIds: [otherReviewer.id, reviewer.id],
    teamIds: [REVIEW_TEAM_ID]
});
const requestedByViewer = createListedReview({
    id: "review-overridden-mine",
    minute: 2,
    state: "overridden",
    stepState: "overridden",
    ownerId: otherReviewer.id,
    requester: reviewer
});

const scopeMatches = (
    review: typeof overridden,
    scope: ReviewListScope,
    viewerCanReassign = false
): boolean => {
    const query = ReviewListQuery.from(
        {
            scope,
            viewerUserId: reviewer.id,
            viewerTeamIds: [REVIEW_TEAM_ID],
            viewerCanReassign,
            models: [review.model],
            where: { state: "all" }
        },
        createReadFilter()
    );
    return query.matches(review);
};

const stateMatches = (state: ReviewListState): boolean => {
    const query = ReviewListQuery.from(
        {
            scope: "all",
            viewerUserId: reviewer.id,
            viewerTeamIds: [REVIEW_TEAM_ID],
            viewerCanReassign: true,
            models: [overridden.model],
            where: { state }
        },
        createReadFilter()
    );
    return query.matches(overridden);
};

const whereOf = (scope: ReviewListScope, state: ReviewListState) => {
    const input = createListInput({ scope, where: { state } });
    const query = ReviewListQuery.from(
        {
            scope,
            viewerUserId: input.viewerUserId,
            viewerTeamIds: input.viewerTeamIds,
            viewerCanReassign: false,
            models: [],
            where: { state }
        },
        createReadFilter()
    );
    return query.where();
};

const overriddenFact: ReviewFact = {
    type: "overridden",
    occurredOn: "2026-10-09T12:00:00.000Z",
    actor: reviewer,
    stepId: "legal",
    fromStepState: "inReview"
};

interface OverriddenRow {
    site: string;
    actual: () => unknown;
    expected: unknown;
}

const OVERRIDDEN_ROWS: OverriddenRow[] = [
    {
        site: "scope assignedToMe, past step owner",
        actual: () => scopeMatches(overridden, "assignedToMe"),
        expected: true
    },
    {
        site: "scope pool, team member",
        actual: () => scopeMatches(overridden, "pool"),
        expected: false
    },
    {
        site: "scope teamInReview, team member",
        actual: () => scopeMatches(overridden, "teamInReview"),
        expected: true
    },
    {
        site: "scope myRequests, requester",
        actual: () => scopeMatches(requestedByViewer, "myRequests"),
        expected: true
    },
    {
        site: "scope all, requester without reassign",
        actual: () => scopeMatches(requestedByViewer, "all"),
        expected: true
    },
    {
        site: "scope all, team member without reassign",
        actual: () => scopeMatches(overridden, "all"),
        expected: true
    },
    { site: "state overridden", actual: () => stateMatches("overridden"), expected: true },
    { site: "state approved", actual: () => stateMatches("approved"), expected: false },
    { site: "state rejected", actual: () => stateMatches("rejected"), expected: false },
    { site: "state inReview", actual: () => stateMatches("inReview"), expected: false },
    { site: "state failed", actual: () => stateMatches("failed"), expected: false },
    {
        site: "empty filter pool x overridden",
        actual: () => ReviewListFilter.from("pool", "overridden").isEmpty(),
        expected: true
    },
    {
        site: "empty filter myRequests x overridden",
        actual: () => ReviewListFilter.from("myRequests", "overridden").isEmpty(),
        expected: false
    },
    {
        site: "empty filter assignedToMe x overridden",
        actual: () => ReviewListFilter.from("assignedToMe", "overridden").isEmpty(),
        expected: false
    },
    {
        site: "where state overridden",
        actual: () => whereOf("all", "overridden").state,
        expected: "overridden"
    },
    {
        site: "where assignedToMe x overridden uses stepOwnerId",
        actual: () => {
            const where = whereOf("assignedToMe", "overridden");
            return [where.state, where.stepOwnerId, where.currentOwnerId];
        },
        expected: ["overridden", reviewer.id, undefined]
    },
    {
        site: "AssignmentRecords.toValues, overridden fact",
        actual: () => AssignmentRecords.toValues(overridden, overriddenFact),
        expected: []
    }
];

describe("overridden review in the list consumers", () => {
    it.each(OVERRIDDEN_ROWS)("$site", ({ actual, expected }) => {
        expect(actual()).toEqual(expected);
    });
});
