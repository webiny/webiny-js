import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createListedReview } from "~tests/api/__helpers/listedReviews.js";
import { createReadFilter } from "~tests/api/__helpers/listedReviews.js";
import { type ListedReviewParams } from "~tests/api/__helpers/listedReviews.js";
import { ARTICLE_MODEL } from "~tests/api/__helpers/fixtures.js";
import { OTHER_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { otherReviewer } from "~tests/api/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";
import { ReviewListQuery } from "~/api/domain/review/ReviewListQuery.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewListMatchParams } from "~/api/domain/review/types.js";
import type { ReviewListWhere } from "~/api/domain/review/types.js";
import type { ReviewListScope } from "~/shared/review/ReviewListScope.js";
import type { ReviewListState } from "~/shared/review/ReviewListState.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { toSaveData } from "~tests/api/__helpers/fixtures.js";
import { createFailedAutomationReview } from "~tests/api/__helpers/stepRunReviews.js";
import { createRunningAutomationReview } from "~tests/api/__helpers/stepRunReviews.js";

const matchesList = (review: ReviewData, params: ReviewListMatchParams): boolean => {
    return ReviewListQuery.from(params, createReadFilter()).matches(review);
};

interface MatchCase {
    name: string;
    scope: ReviewListScope;
    review: Partial<ListedReviewParams>;
    where?: ReviewListWhere;
    expected: boolean;
}

const ALL_SCOPES: ReviewListScope[] = ["assignedToMe", "pool", "teamInReview", "myRequests", "all"];
const ALL_STATES: ReviewListState[] = ["all", "inReview", "failed", "approved", "rejected"];

const MATCHING: Record<ReviewListScope, Partial<ListedReviewParams>> = {
    assignedToMe: { stepState: "inReview", ownerId: reviewer.id },
    pool: { stepState: "awaiting" },
    teamInReview: { stepState: "inReview", ownerId: otherReviewer.id },
    myRequests: { requester: reviewer },
    all: {}
};

const COMMON_CASES: MatchCase[] = ALL_SCOPES.flatMap(scope => [
    { name: "active", scope, review: MATCHING[scope], expected: true },
    {
        name: "inactive",
        scope,
        review: { ...MATCHING[scope], isActive: false },
        expected: false
    },
    {
        name: "other model",
        scope,
        review: { ...MATCHING[scope], model: "cms.other" },
        expected: false
    },
    {
        name: "title words anywhere, any case",
        scope,
        review: { ...MATCHING[scope], title: "Spring LAUNCH plan" },
        where: { titleContains: "launch  spring" },
        expected: true
    },
    {
        name: "title missing a word",
        scope,
        review: { ...MATCHING[scope], title: "Spring LAUNCH plan" },
        where: { titleContains: "spring sale" },
        expected: false
    }
]);

const SCOPE_CASES: MatchCase[] = [
    {
        name: "owner is viewer, in review",
        scope: "assignedToMe",
        review: { stepState: "inReview", ownerId: reviewer.id },
        expected: true
    },
    {
        name: "owner is viewer, approved (held the final step)",
        scope: "assignedToMe",
        review: { state: "approved", stepState: "approved", ownerId: reviewer.id },
        expected: true
    },
    {
        name: "in review, owner is someone else",
        scope: "assignedToMe",
        review: { stepState: "inReview", ownerId: otherReviewer.id },
        expected: false
    },
    {
        name: "awaiting, shares one of several teams",
        scope: "pool",
        review: { stepState: "awaiting", teamIds: [OTHER_TEAM_ID, REVIEW_TEAM_ID] },
        expected: true
    },
    {
        name: "not awaiting",
        scope: "pool",
        review: { stepState: "inReview", ownerId: otherReviewer.id },
        expected: false
    },
    {
        name: "awaiting, no shared team",
        scope: "pool",
        review: { stepState: "awaiting", teamIds: [OTHER_TEAM_ID] },
        expected: false
    },
    {
        name: "awaiting, the viewer's own request",
        scope: "pool",
        review: { stepState: "awaiting", requester: reviewer },
        expected: false
    },
    {
        name: "owned by someone else, shared team",
        scope: "teamInReview",
        review: { stepState: "inReview", ownerId: otherReviewer.id },
        expected: true
    },
    {
        name: "no owner",
        scope: "teamInReview",
        review: { stepState: "awaiting", ownerId: null },
        expected: false
    },
    {
        name: "owned by the viewer",
        scope: "teamInReview",
        review: { stepState: "inReview", ownerId: reviewer.id },
        expected: false
    },
    {
        name: "owned by someone else, no shared team",
        scope: "teamInReview",
        review: { stepState: "inReview", ownerId: otherReviewer.id, teamIds: [OTHER_TEAM_ID] },
        expected: false
    },
    {
        name: "requested by the viewer",
        scope: "myRequests",
        review: { requester: reviewer },
        expected: true
    },
    {
        name: "requested by someone else",
        scope: "myRequests",
        review: { requester: otherReviewer },
        expected: false
    },
    {
        name: "with reassign: anyone's review, any team",
        scope: "all",
        review: { requester: otherReviewer, teamIds: [OTHER_TEAM_ID] },
        expected: true
    }
];

interface StateCase {
    name: string;
    review: Partial<ListedReviewParams>;
    states: ReviewListState[];
}

const STATE_CASES: StateCase[] = [
    { name: "awaiting", review: { stepState: "awaiting" }, states: ["all", "inReview"] },
    {
        name: "in review",
        review: { stepState: "inReview", ownerId: otherReviewer.id },
        states: ["all", "inReview"]
    },
    {
        name: "step failed",
        review: { stepState: "failed", stepType: "ai" },
        states: ["all", "failed"]
    },
    {
        name: "approved",
        review: { state: "approved", stepState: "approved" },
        states: ["all", "approved"]
    },
    {
        name: "rejected",
        review: { state: "rejected", stepState: "rejected" },
        states: ["all", "rejected"]
    }
];

const STATE_MATRIX = STATE_CASES.flatMap(testCase =>
    ALL_STATES.map(state => ({
        name: testCase.name,
        review: testCase.review,
        state,
        expected: testCase.states.includes(state)
    }))
);

const match = (
    scope: ReviewListScope,
    review: Partial<ListedReviewParams>,
    where = {},
    viewerCanReassign = true
) => {
    return matchesList(createListedReview({ id: "review-1", minute: 1, ...review }), {
        scope,
        viewerUserId: reviewer.id,
        viewerTeamIds: [REVIEW_TEAM_ID],
        viewerCanReassign,
        models: [ARTICLE_MODEL],
        where
    });
};

interface InvolvedCase {
    name: string;
    review: Partial<ListedReviewParams>;
    expected: boolean;
}

const INVOLVED_CASES: InvolvedCase[] = [
    {
        name: "requested by the viewer",
        review: { requester: reviewer, teamIds: [OTHER_TEAM_ID] },
        expected: true
    },
    {
        name: "current step of one of the viewer's teams",
        review: { requester: otherReviewer, teamIds: [OTHER_TEAM_ID, REVIEW_TEAM_ID] },
        expected: true
    },
    {
        name: "the viewer owns the current step",
        review: {
            requester: otherReviewer,
            teamIds: [OTHER_TEAM_ID],
            stepState: "inReview",
            ownerId: reviewer.id
        },
        expected: true
    },
    {
        name: "the viewer owned an earlier step",
        review: {
            requester: otherReviewer,
            teamIds: [OTHER_TEAM_ID],
            stepState: "inReview",
            ownerId: otherReviewer.id,
            stepOwnerIds: [reviewer.id, otherReviewer.id]
        },
        expected: true
    },
    {
        name: "someone else's review of another team",
        review: {
            requester: otherReviewer,
            teamIds: [OTHER_TEAM_ID],
            stepState: "inReview",
            ownerId: otherReviewer.id
        },
        expected: false
    }
];

const OWNED_STEP_CASES: MatchCase[] = [
    {
        name: "approved, the viewer owned the first step only",
        scope: "assignedToMe",
        review: {
            state: "approved",
            stepState: "approved",
            ownerId: otherReviewer.id,
            stepOwnerIds: [reviewer.id, otherReviewer.id]
        },
        expected: true
    },
    {
        name: "rejected, the viewer owned the first step only",
        scope: "assignedToMe",
        review: {
            state: "rejected",
            stepState: "rejected",
            ownerId: otherReviewer.id,
            stepOwnerIds: [reviewer.id, otherReviewer.id]
        },
        expected: true
    },
    {
        name: "approved, the viewer owned no step",
        scope: "assignedToMe",
        review: {
            state: "approved",
            stepState: "approved",
            ownerId: otherReviewer.id,
            stepOwnerIds: [otherReviewer.id, otherReviewer.id]
        },
        expected: false
    },
    {
        name: "in review, the viewer owned an earlier step",
        scope: "assignedToMe",
        review: {
            stepState: "inReview",
            ownerId: otherReviewer.id,
            stepOwnerIds: [reviewer.id, otherReviewer.id]
        },
        expected: false
    }
];

describe("ReviewListQuery.matches", () => {
    it.each([...COMMON_CASES, ...SCOPE_CASES, ...OWNED_STEP_CASES])(
        "$scope: $name -> $expected",
        ({ scope, review, where, expected }) => {
            expect(match(scope, review, where ?? {})).toBe(expected);
        }
    );

    it.each(INVOLVED_CASES)("all without reassign: $name -> $expected", ({ review, expected }) => {
        expect(match("all", review, {}, false)).toBe(expected);
    });

    it("does not count an AI owner, which carries the requester's id, as owning a step", () => {
        const review = createListedReview({
            id: "review-1",
            minute: 1,
            requester: reviewer,
            state: "approved",
            stepState: "approved"
        });
        review.steps[0].owner = { type: "ai", id: reviewer.id, displayName: "AI" };

        expect(
            matchesList(review, {
                scope: "assignedToMe",
                viewerUserId: reviewer.id,
                viewerTeamIds: [REVIEW_TEAM_ID],
                viewerCanReassign: false,
                models: [ARTICLE_MODEL],
                where: { state: "approved" }
            })
        ).toBe(false);
    });

    it.each(STATE_MATRIX)("state $state: $name -> $expected", ({ review, state, expected }) => {
        expect(match("all", review, { state })).toBe(expected);
    });

    it("ANDs the scope and the state", () => {
        const approvedOwn = {
            requester: reviewer,
            state: "approved",
            stepState: "approved"
        } as const;

        expect(match("myRequests", approvedOwn, { state: "approved" })).toBe(true);
        expect(match("myRequests", approvedOwn, { state: "inReview" })).toBe(false);
        expect(match("pool", { stepState: "awaiting" }, { state: "inReview" })).toBe(true);
        expect(match("pool", { stepState: "awaiting" }, { state: "approved" })).toBe(false);
    });
});

const matches = (
    review: ReviewData,
    scope: ReviewListScope,
    viewerUserId: string,
    state: ReviewListState = "failed"
): boolean => {
    return matchesList(review, {
        scope,
        viewerUserId,
        viewerTeamIds: [REVIEW_TEAM_ID],
        viewerCanReassign: true,
        models: [ARTICLE_MODEL],
        where: { state }
    });
};

describe("review lists with a step failed through Review.fail", () => {
    it("lists the failed automation step as failed in all, and in no other scope but the requester's", () => {
        const review = toSaveData(createFailedAutomationReview());

        expect(review).toMatchObject({
            currentStepState: "failed",
            currentStepType: "automation"
        });
        expect(matches(review, "all", "user-viewer")).toBe(true);
        expect(matches(review, "assignedToMe", requester.id)).toBe(false);
        expect(matches(review, "pool", "user-viewer")).toBe(false);
        expect(matches(review, "teamInReview", "user-viewer")).toBe(false);
        expect(matches(review, "myRequests", requester.id)).toBe(true);
        expect(matches(review, "myRequests", "user-viewer")).toBe(false);
    });

    it("filters the requester's own requests by the failed state", () => {
        const review = toSaveData(createFailedAutomationReview());

        expect(matches(review, "myRequests", requester.id, "failed")).toBe(true);
        expect(matches(review, "myRequests", requester.id, "inReview")).toBe(false);
        expect(matches(review, "myRequests", requester.id, "all")).toBe(true);
    });

    it("does not list a running automation step as failed", () => {
        const review = toSaveData(createRunningAutomationReview());

        expect(matches(review, "all", "user-viewer")).toBe(false);
        expect(matches(review, "all", "user-viewer", "inReview")).toBe(true);
        expect(matches(review, "assignedToMe", requester.id, "all")).toBe(false);
    });
});
