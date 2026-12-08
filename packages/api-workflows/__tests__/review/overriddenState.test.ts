import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createListedReview } from "~tests/__helpers/listedReviews.js";
import { createReadFilter } from "~tests/__helpers/listedReviews.js";
import { createListInput } from "~tests/__helpers/listedReviews.js";
import { createRequestedReview } from "~tests/__helpers/fixtures.js";
import { otherReviewer } from "~tests/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/__helpers/fixtures.js";
import { reviewer } from "~tests/__helpers/fixtures.js";
import { toSaveData } from "~tests/__helpers/fixtures.js";
import { matchesReviewListScope } from "~/domain/review/matchesReviewListScope.js";
import { matchesReviewListState } from "~/domain/review/matchesReviewListState.js";
import { isEmptyReviewListFilter } from "~/domain/review/isEmptyReviewListFilter.js";
import { createReviewListWhere } from "~/features/review/ListReviews/createReviewListWhere.js";
import { toReviewStepRunInfo } from "~/features/stepRun/GetReviewStepRun/toReviewStepRunInfo.js";
import { toAssignmentRecordValues } from "~/domain/assignment/toAssignmentRecordValues.js";
import type { ReviewListScope } from "~/domain/review/ReviewListScope.js";
import type { ReviewListState } from "~/domain/review/ReviewListState.js";
import type { ReviewFact } from "~/domain/review/facts.js";

/**
 * Overridden review: the interrupted step "legal" is owned by `otherReviewer` and kept current;
 * the viewer `reviewer` (member of REVIEW_TEAM_ID) owned the second step in the past.
 */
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
    return matchesReviewListScope(review, {
        scope,
        viewerUserId: reviewer.id,
        viewerTeamIds: [REVIEW_TEAM_ID],
        viewerCanReassign
    });
};

const stateMatches = (state: ReviewListState): boolean => {
    return matchesReviewListState(overridden, state);
};

const whereOf = (scope: ReviewListScope, state: ReviewListState) => {
    const input = createListInput({ scope, where: { state } });
    return createReviewListWhere(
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
        actual: () => isEmptyReviewListFilter("pool", "overridden"),
        expected: true
    },
    {
        site: "empty filter myRequests x overridden",
        actual: () => isEmptyReviewListFilter("myRequests", "overridden"),
        expected: false
    },
    {
        site: "empty filter assignedToMe x overridden",
        actual: () => isEmptyReviewListFilter("assignedToMe", "overridden"),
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
        site: "toReviewStepRunInfo, current attempt of an overridden step",
        actual: () => {
            const data = toSaveData(createRequestedReview());
            const step = { ...data.steps[0], state: "overridden" as const, taskId: "task-1" };
            const info = toReviewStepRunInfo({
                step,
                taskId: "task-1",
                task: {
                    taskStatus: "running",
                    iterations: 1,
                    startedOn: null,
                    finishedOn: null,
                    output: {}
                } as never
            });
            return [info.outcome, info.status];
        },
        expected: ["overridden", "running"]
    },
    {
        site: "toAssignmentRecordValues, overridden fact",
        actual: () => toAssignmentRecordValues(overridden, overriddenFact),
        expected: []
    }
];

describe("overridden review in the list consumers", () => {
    it.each(OVERRIDDEN_ROWS)("$site", ({ actual, expected }) => {
        expect(actual()).toEqual(expected);
    });
});
