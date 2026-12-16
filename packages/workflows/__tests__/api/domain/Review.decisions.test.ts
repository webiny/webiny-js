import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Review } from "~/api/domain/review/Review.js";
import type { Actor } from "~/api/domain/review/types.js";
import { aiActor } from "~tests/api/__helpers/fixtures.js";
import { ARTICLE_MODEL } from "~tests/api/__helpers/fixtures.js";
import { createRequestedReview } from "~tests/api/__helpers/fixtures.js";
import { createStartedReview } from "~tests/api/__helpers/fixtures.js";
import { createWorkflow } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { NOW } from "~tests/api/__helpers/fixtures.js";
import { otherReviewer } from "~tests/api/__helpers/fixtures.js";
import { poolResolution } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";
import { targetContext } from "~tests/api/__helpers/fixtures.js";

const LATER = "2026-10-09T11:00:00.000Z";
const EARLIER = "2026-10-01T00:00:00.000Z";

const decision = (actor: Actor, comment: string | null = null, stepId = "legal") => {
    return { stepId, actor, actorTeamIds: [REVIEW_TEAM_ID], comment, now: LATER };
};

const moveToSecondStep = (review: Review): void => {
    expectOk(review.approve(decision(reviewer)));
    expectOk(review.reach({ resolution: poolResolution(), actor: reviewer, now: LATER }));
    expectOk(
        review.start({
            stepId: "editorial",
            actor: reviewer,
            actorTeamIds: [REVIEW_TEAM_ID],
            now: LATER
        })
    );
    review.pullFacts();
};

const requestWithOwner = (owner: Actor): Review => {
    const review = expectOk(
        Review.request({
            id: "review-1",
            workflow: createWorkflow(),
            model: ARTICLE_MODEL,
            targetId: "article-1",
            targetRevisionId: "article-1#0001",
            title: "Article 1",
            targetContext,
            picks: [],
            requester,
            now: NOW
        })
    );
    expectOk(
        review.reach({
            resolution: {
                owner,
                candidateTeamIds: [REVIEW_TEAM_ID],
                assignment: { source: "roundRobin" },
                records: []
            },
            actor: requester,
            now: NOW
        })
    );
    return review;
};

describe("Review owner type checks", () => {
    it("does not let the requester approve or reject an AI-owned step", () => {
        const review = requestWithOwner(aiActor);
        review.pullFacts();

        const approved = review.approve(decision(requester));
        const rejected = review.reject(decision(requester));

        expect(approved.isFail()).toBe(true);
        expect(approved.error.code).toBe("Workflows/Review/NotOwner");
        expect(rejected.isFail()).toBe(true);
        expect(rejected.error.code).toBe("Workflows/Review/NotOwner");
        expect(review.pullFacts()).toEqual([]);
    });
});

describe("Review.approve", () => {
    it("approves the current step and leaves the next step to be reached", () => {
        const review = createStartedReview();

        const result = review.approve(decision(reviewer, "Looks good."));

        expect(result.isOk()).toBe(true);
        expect(review.toData().steps[0]).toMatchObject({
            state: "approved",
            comment: "Looks good.",
            finishedOn: LATER,
            owner: reviewer
        });
        expect(review.getStepToReach()?.id).toBe("editorial");
        expect(review.pullFacts()).toEqual([
            {
                type: "stepApproved",
                occurredOn: LATER,
                actor: reviewer,
                change: { stepId: "legal", fromState: "inReview", toState: "approved" },
                comment: "Looks good."
            }
        ]);
    });

    it("approves the review when the last step is approved", () => {
        const review = createStartedReview();
        moveToSecondStep(review);

        const result = review.approve(decision(reviewer, null, "editorial"));

        expect(result.isOk()).toBe(true);
        expect(review.pullFacts().map(fact => fact.type)).toEqual(["stepApproved", "approved"]);
        review.prepareForSave();
        expect(review.toData()).toMatchObject({
            state: "approved",
            isActive: true,
            currentStepId: "editorial",
            currentStepState: "approved",
            currentOwnerId: reviewer.id,
            currentCandidateTeamIds: [REVIEW_TEAM_ID]
        });
        expect(review.getSystemWorkflow()).toEqual({
            workflowId: "workflow-1",
            reviewState: "approved",
            stepId: "editorial",
            stepName: "Editorial review",
            stepState: "approved"
        });
        expect(review.getStepToReach()).toBeNull();
    });

    it("lets only the owner approve", () => {
        const review = createStartedReview();

        const result = review.approve(decision(otherReviewer));

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/NotOwner");
    });

    it("fails when the step is not the current step", () => {
        const review = createStartedReview();

        const result = review.approve(decision(reviewer, null, "editorial"));

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/StepNotCurrent");
        expect(result.error.data).toEqual({
            reviewId: "review-1",
            stepId: "editorial",
            currentStepId: "legal"
        });
        expect(review.toData().steps[0].state).toBe("inReview");
        expect(review.pullFacts()).toEqual([]);
    });

    it("cannot approve a step that is not in review", () => {
        const review = createRequestedReview();

        const result = review.approve(decision(reviewer));

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/InvalidState");
    });

    it("lets an AI owner approve through the same path", () => {
        const review = requestWithOwner(aiActor);

        const result = review.approve(decision(aiActor, "No issues found."));

        expect(result.isOk()).toBe(true);
        expect(review.toData().steps[0].state).toBe("approved");
    });

    it("refuses an owner who left the step's teams", () => {
        const review = createStartedReview();

        const result = review.approve({ ...decision(reviewer), actorTeamIds: [] });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/NotCandidate");
        expect(review.toData().steps[0].state).toBe("inReview");
        expect(review.pullFacts()).toEqual([]);
    });
});

describe("Review.reject", () => {
    it("keeps the rejecting step and its owner as current", () => {
        const review = createStartedReview();

        const result = review.reject(decision(reviewer, "Needs another pass."));

        expect(result.isOk()).toBe(true);
        review.prepareForSave();
        expect(review.pullFacts()).toEqual([
            {
                type: "stepRejected",
                occurredOn: LATER,
                actor: reviewer,
                change: { stepId: "legal", fromState: "inReview", toState: "rejected" },
                comment: "Needs another pass."
            }
        ]);
        expect(review.toData()).toMatchObject({
            state: "rejected",
            isActive: true,
            currentStepId: "legal",
            currentStepState: "rejected",
            currentOwnerId: reviewer.id,
            lastChangedOn: LATER
        });
        expect(review.getSystemWorkflow()).toEqual({
            workflowId: "workflow-1",
            reviewState: "rejected",
            stepId: "legal",
            stepName: "Legal review",
            stepState: "rejected"
        });
        expect(review.getStepToReach()).toBeNull();
        expect(review.approve(decision(reviewer)).isFail()).toBe(true);
        expect(review.cancel({ actor: requester, now: LATER }).error.code).toBe(
            "Workflows/Review/InvalidState"
        );
    });

    it("lets only the owner reject", () => {
        const review = createStartedReview();

        const result = review.reject(decision(otherReviewer, "Not ready to publish."));

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/NotOwner");
        expect(review.toData().state).toBe("inProgress");
    });

    it("cannot reject an awaiting step", () => {
        const review = createRequestedReview();

        const result = review.reject(decision(reviewer, "Not ready to publish."));

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/InvalidState");
        expect(result.error.data).toMatchObject({ transition: "reject", stepState: "awaiting" });
    });

    it("refuses an owner who left the step's teams", () => {
        const review = createStartedReview();

        const result = review.reject({
            ...decision(reviewer, "Needs another pass."),
            actorTeamIds: []
        });

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Workflows/Review/NotCandidate");
        expect(review.toData().steps[0].state).toBe("inReview");
        expect(review.pullFacts()).toEqual([]);
    });
});

describe("Review.cancel", () => {
    it("clears the current-step fields on cancel", () => {
        const review = createStartedReview();

        const result = review.cancel({ actor: requester, now: LATER });

        expect(result.isOk()).toBe(true);
        review.prepareForSave();
        expect(review.toData()).toMatchObject({
            state: "cancelled",
            isActive: false,
            currentStepId: null,
            currentStepState: null,
            currentOwnerId: null,
            currentCandidateTeamIds: [],
            lastChangedOn: LATER
        });
        expect(review.toData().steps[0].owner).toEqual(reviewer);
        expect(review.getSystemWorkflow()).toBeNull();
        expect(review.pullFacts()).toEqual([
            {
                type: "cancelled",
                occurredOn: LATER,
                actor: requester,
                stepId: "legal",
                stepState: "inReview",
                reason: null
            }
        ]);
    });

    it("records the cancel reason on the fact", () => {
        const review = createStartedReview();

        expectOk(review.cancel({ actor: requester, now: LATER, reason: "content trashed" }));

        expect(review.pullFacts()).toEqual([
            {
                type: "cancelled",
                occurredOn: LATER,
                actor: requester,
                stepId: "legal",
                stepState: "inReview",
                reason: "content trashed"
            }
        ]);
    });

    it("cannot cancel a cancelled review", () => {
        const review = createStartedReview();
        expectOk(review.cancel({ actor: requester, now: LATER }));

        review.pullFacts();

        const result = review.cancel({ actor: requester, now: LATER });

        expect(result.isFail()).toBe(true);
        expect(result.error.data).toMatchObject({ transition: "cancel", reviewState: "cancelled" });
        expect(review.pullFacts()).toEqual([]);
    });

    it("cannot cancel an approved review", () => {
        const review = createStartedReview();
        moveToSecondStep(review);
        expectOk(review.approve(decision(reviewer, null, "editorial")));
        review.pullFacts();

        const result = review.cancel({ actor: requester, now: LATER });

        expect(result.isFail()).toBe(true);
        expect(result.error.data).toMatchObject({ transition: "cancel", reviewState: "approved" });
        expect(review.pullFacts()).toEqual([]);
    });
});

describe("Review.prepareForSave", () => {
    it("keeps the stored lastChangedOn when it is later than the newest fact", () => {
        const review = createRequestedReview();
        expectOk(
            review.start({
                stepId: "legal",
                actor: reviewer,
                actorTeamIds: [REVIEW_TEAM_ID],
                now: EARLIER
            })
        );
        expect(review.toData().lastChangedOn).toBe(NOW);

        review.prepareForSave();

        expect(review.toData().lastChangedOn).toBe(NOW);
    });

    it("sets lastChangedOn from the newest fact and refreshes the current step", () => {
        const review = createRequestedReview();
        expectOk(
            review.start({
                stepId: "legal",
                actor: reviewer,
                actorTeamIds: [REVIEW_TEAM_ID],
                now: LATER
            })
        );

        review.prepareForSave();

        expect(review.toData()).toMatchObject({
            lastChangedOn: LATER,
            currentStepId: "legal",
            currentStepState: "inReview",
            currentOwnerId: reviewer.id,
            currentCandidateTeamIds: [REVIEW_TEAM_ID]
        });
        expect(review.getSystemWorkflow()).toEqual({
            workflowId: "workflow-1",
            reviewState: "inProgress",
            stepId: "legal",
            stepName: "Legal review",
            stepState: "inReview"
        });
    });

    it("refreshes the current step to the next pool step after approve", () => {
        const review = createStartedReview();
        expectOk(review.approve(decision(reviewer)));
        expectOk(review.reach({ resolution: poolResolution(), actor: reviewer, now: LATER }));

        review.prepareForSave();

        expect(review.toData()).toMatchObject({
            state: "inProgress",
            isActive: true,
            currentStepId: "editorial",
            currentStepState: "awaiting",
            currentOwnerId: null,
            currentCandidateTeamIds: [REVIEW_TEAM_ID],
            lastChangedOn: LATER
        });
    });

    it("keeps lastChangedOn when no review event happened", () => {
        const review = createRequestedReview();
        review.prepareForSave();
        review.pullFacts();
        const reloaded = Review.fromData({ ...review.toData(), lastChangedOn: EARLIER });

        reloaded.prepareForSave();

        expect(reloaded.toData().lastChangedOn).toBe(EARLIER);
    });

    it("never sets currentOwnerId for an AI owner", () => {
        const review = requestWithOwner(aiActor);

        review.prepareForSave();

        expect(review.toData()).toMatchObject({
            currentStepId: "legal",
            currentStepState: "inReview",
            currentOwnerId: null
        });
    });
});

describe("Review.getSystemWorkflow", () => {
    it("derives the value from the steps without prepareForSave", () => {
        const review = createRequestedReview();

        expect(review.getSystemWorkflow()).toEqual({
            workflowId: "workflow-1",
            reviewState: "inProgress",
            stepId: "legal",
            stepName: "Legal review",
            stepState: "awaiting"
        });

        const started = createStartedReview();
        expectOk(started.reject(decision(reviewer, "Not ready to publish.")));

        expect(started.getSystemWorkflow()).toEqual({
            workflowId: "workflow-1",
            reviewState: "rejected",
            stepId: "legal",
            stepName: "Legal review",
            stepState: "rejected"
        });
    });
});

describe("Review.fromData and toData", () => {
    it("isolates the aggregate from the data it was built from and the data it returns", () => {
        const source = createRequestedReview().toData();
        const review = Review.fromData(source);

        source.steps[0].title = "Changed through the input";
        review.toData().steps[0].title = "Changed through the output";
        review.toData().steps[0].candidateTeamIds.push("team-leak");

        expect(review.toData().steps[0].title).toBe("Legal review");
        expect(review.toData().steps[0].candidateTeamIds).toEqual([REVIEW_TEAM_ID]);
    });
});
