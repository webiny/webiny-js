import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Review } from "~/domain/review/Review.js";
import type { Actor } from "~/domain/review/types.js";
import { createStartedReview } from "~tests/__helpers/fixtures.js";
import { editor } from "~tests/__helpers/fixtures.js";
import { expectOk } from "~tests/__helpers/fixtures.js";
import { poolResolution } from "~tests/__helpers/fixtures.js";
import { requester } from "~tests/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/__helpers/fixtures.js";
import { reviewer } from "~tests/__helpers/fixtures.js";

const LATER = "2026-10-09T11:00:00.000Z";
const OVERRIDE_ON = "2026-10-09T12:00:00.000Z";

const decision = (actor: Actor, comment: string | null = null, stepId = "legal") => {
    return { stepId, actor, actorTeamIds: [REVIEW_TEAM_ID], comment, now: LATER };
};

/** Approves both steps as `reviewer`; facts are cleared. */
const approveAll = (review: Review): void => {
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
    expectOk(review.approve(decision(reviewer, null, "editorial")));
    review.pullFacts();
};

describe("Review.override", () => {
    it("overrides an in-progress review on its interrupted step", () => {
        const review = createStartedReview();
        review.prepareForSave();
        const before = review.toData();

        expect(review.checkOverride().isOk()).toBe(true);
        const result = review.override({ actor: editor, now: OVERRIDE_ON });

        expect(result.isOk()).toBe(true);
        expect(review.pullFacts()).toEqual([
            {
                type: "overridden",
                occurredOn: OVERRIDE_ON,
                actor: editor,
                stepId: "legal",
                fromStepState: "inReview"
            }
        ]);
        review.prepareForSave();
        const data = review.toData();
        expect(data).toMatchObject({
            state: "overridden",
            isActive: true,
            currentStepId: "legal",
            currentStepState: "overridden",
            currentStepType: before.currentStepType,
            currentOwnerId: before.currentOwnerId,
            currentCandidateTeamIds: before.currentCandidateTeamIds,
            overriddenBy: editor,
            overriddenOn: OVERRIDE_ON
        });
        expect(data.currentOwnerId).toBe(reviewer.id);
        expect(data.steps[0]).toMatchObject({
            state: "overridden",
            owner: reviewer,
            finishedOn: OVERRIDE_ON
        });
        expect(review.getSystemWorkflow()).toMatchObject({
            stepId: "legal",
            stepState: "overridden",
            reviewState: "overridden"
        });
    });

    it("overrides a rejected review; the rejected fact stays", () => {
        const review = createStartedReview();
        expectOk(review.reject(decision(reviewer, "This needs more work.")));

        expectOk(review.override({ actor: editor, now: OVERRIDE_ON }));

        expect(review.pullFacts().map(fact => fact.type)).toEqual(["stepRejected", "overridden"]);
        review.prepareForSave();
        const data = review.toData();
        expect(data.state).toBe("overridden");
        expect(data.currentStepId).toBe("legal");
        expect(data.currentStepState).toBe("overridden");
        // The rejected step keeps its finish time.
        expect(data.steps[0].finishedOn).toBe(LATER);
    });

    it("records the rejected step state on the fact", () => {
        const review = createStartedReview();
        expectOk(review.reject(decision(reviewer, "This needs more work.")));
        review.pullFacts();

        expectOk(review.override({ actor: editor, now: OVERRIDE_ON }));

        expect(review.pullFacts()).toMatchObject([
            { type: "overridden", stepId: "legal", fromStepState: "rejected" }
        ]);
    });

    it("refuses approved, overridden and cancelled reviews", () => {
        const approved = createStartedReview();
        approveAll(approved);

        const overridden = createStartedReview();
        expectOk(overridden.override({ actor: editor, now: OVERRIDE_ON }));
        overridden.pullFacts();

        const cancelled = createStartedReview();
        expectOk(cancelled.cancel({ actor: requester, now: LATER }));
        cancelled.pullFacts();

        for (const review of [approved, overridden, cancelled]) {
            const check = review.checkOverride();
            expect(check.isFail()).toBe(true);
            expect(check.error.code).toBe("Workflows/Review/InvalidState");
            expect(check.error.data.transition).toBe("override");

            const result = review.override({ actor: editor, now: OVERRIDE_ON });
            expect(result.isFail()).toBe(true);
            expect(result.error.code).toBe("Workflows/Review/InvalidState");
            expect(review.pullFacts()).toEqual([]);
        }
    });

    it("refuses cancel afterwards", () => {
        const review = createStartedReview();
        expectOk(review.override({ actor: editor, now: OVERRIDE_ON }));

        expect(review.checkCancel().isFail()).toBe(true);
    });
});
