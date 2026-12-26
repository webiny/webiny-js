import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewViewerPolicy } from "~/api/domain/review/ReviewViewerPolicy.js";
import { Review } from "~/api/domain/review/Review.js";
import { aiActor } from "~tests/api/__helpers/fixtures.js";
import { ARTICLE_MODEL } from "~tests/api/__helpers/fixtures.js";
import { createRequestedReview } from "~tests/api/__helpers/fixtures.js";
import { createStartedReview } from "~tests/api/__helpers/fixtures.js";
import { createWorkflow } from "~tests/api/__helpers/fixtures.js";
import { expectOk } from "~tests/api/__helpers/fixtures.js";
import { NOW } from "~tests/api/__helpers/fixtures.js";
import { OTHER_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { otherReviewer } from "~tests/api/__helpers/fixtures.js";
import { poolResolution } from "~tests/api/__helpers/fixtures.js";
import { requester } from "~tests/api/__helpers/fixtures.js";
import { REVIEW_TEAM_ID } from "~tests/api/__helpers/fixtures.js";
import { reviewer } from "~tests/api/__helpers/fixtures.js";
import { targetContext } from "~tests/api/__helpers/fixtures.js";
import { toSaveData } from "~tests/api/__helpers/fixtures.js";
import { AUTOMATION_STEP_ID } from "~tests/api/__helpers/stepRunReviews.js";
import { createFailedAutomationReview } from "~tests/api/__helpers/stepRunReviews.js";
import { createPendingAutomationReview } from "~tests/api/__helpers/stepRunReviews.js";
import { createRunningAutomationReview } from "~tests/api/__helpers/stepRunReviews.js";
import { automationActor } from "~tests/api/__helpers/stepRunReviews.js";
import type { WorkflowsPermissionSet } from "~/shared/permissions/WorkflowsPermissionSet.js";
import type { Actor } from "~/api/domain/review/types.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewPermissionViewer } from "~/api/domain/review/types.js";
import type { ReviewViewer } from "~/api/domain/review/types.js";
import type { ReviewViewerFlags } from "~/api/domain/review/types.js";

describe("ReviewViewerPolicy: target access", () => {
    const ALL_TRUE: ReviewViewerFlags = {
        canStart: true,
        canTakeOver: true,
        canApprove: true,
        canReject: true,
        canCancel: true,
        canReassign: true,
        canRestart: true
    };

    const ALL_FALSE: ReviewViewerFlags = {
        canStart: false,
        canTakeOver: false,
        canApprove: false,
        canReject: false,
        canCancel: false,
        canReassign: false,
        canRestart: false
    };

    describe("withTargetAccess", () => {
        it("clears every flag without read access", () => {
            expect(ReviewViewerPolicy.withTargetAccess(ALL_TRUE, { canRead: false })).toEqual(
                ALL_FALSE
            );
        });

        it("keeps the flags with read access", () => {
            const flags: ReviewViewerFlags = { ...ALL_FALSE, canApprove: true, canCancel: true };

            expect(ReviewViewerPolicy.withTargetAccess(flags, { canRead: true })).toEqual(flags);
        });
    });
});

describe("ReviewViewerPolicy: viewer flags", () => {
    const flagsOf = (data: ReviewData, viewer: ReviewViewer): ReviewViewerFlags => {
        return ReviewViewerPolicy.for(viewer).flagsFor(data, viewer.teamIds);
    };

    const LATER = "2026-10-09T11:00:00.000Z";

    const NO_PERMISSIONS: WorkflowsPermissionSet = {
        fullAccess: false,
        editor: false,
        reassign: false
    };
    const REASSIGN: WorkflowsPermissionSet = { fullAccess: false, editor: false, reassign: true };
    const FULL_ACCESS: WorkflowsPermissionSet = { fullAccess: true, editor: true, reassign: true };

    const NO_FLAGS: ReviewViewerFlags = {
        canStart: false,
        canTakeOver: false,
        canApprove: false,
        canReject: false,
        canCancel: false,
        canReassign: false,
        canRestart: false
    };

    interface ViewerOverrides {
        teamIds?: string[];
        permissions?: WorkflowsPermissionSet;
    }

    const viewerOf = (actor: Actor, overrides: ViewerOverrides = {}): ReviewViewer => {
        return {
            actor,
            teamIds: overrides.teamIds ?? [REVIEW_TEAM_ID],
            permissions: overrides.permissions ?? NO_PERMISSIONS
        };
    };

    const outsiderOf = (permissions: WorkflowsPermissionSet = NO_PERMISSIONS): ReviewViewer => {
        return viewerOf(otherReviewer, { teamIds: [OTHER_TEAM_ID], permissions });
    };

    const legal = (actor: Actor) => {
        return { stepId: "legal", actor, actorTeamIds: [REVIEW_TEAM_ID], now: LATER };
    };

    const awaitingReview = (): ReviewData => toSaveData(createRequestedReview());

    const inReviewReview = (): ReviewData => toSaveData(createStartedReview());

    const aiOwnedReview = (): ReviewData => {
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
                    owner: aiActor,
                    candidateTeamIds: [REVIEW_TEAM_ID],
                    assignment: { source: "roundRobin" },
                    records: []
                },
                actor: requester,
                now: NOW
            })
        );
        return toSaveData(review);
    };

    const automationActor: Actor = {
        type: "automation",
        id: "user-requester",
        displayName: "Automation check"
    };

    const pendingNextStepReview = (): ReviewData => {
        const review = createStartedReview();
        expectOk(review.approve({ ...legal(reviewer), comment: null }));
        return toSaveData(review);
    };

    const approvedReview = (): ReviewData => {
        const review = createStartedReview();
        expectOk(review.approve({ ...legal(reviewer), comment: null }));
        expectOk(review.reach({ resolution: poolResolution(), actor: reviewer, now: LATER }));
        expectOk(review.start({ ...legal(reviewer), stepId: "editorial" }));
        expectOk(review.approve({ ...legal(reviewer), stepId: "editorial", comment: null }));
        return toSaveData(review);
    };

    const rejectedReview = (): ReviewData => {
        const review = createStartedReview();
        expectOk(review.reject({ ...legal(reviewer), comment: "Needs sources." }));
        return toSaveData(review);
    };

    const cancelledReview = (): ReviewData => {
        const review = createStartedReview();
        expectOk(review.cancel({ actor: requester, now: LATER }));
        return toSaveData(review);
    };

    const failedReview = (): ReviewData => toSaveData(createFailedAutomationReview());

    const runningAutomationReview = (): ReviewData => toSaveData(createRunningAutomationReview());

    const failedBeforeStartReview = (): ReviewData => {
        const review = createPendingAutomationReview();
        expectOk(
            review.fail({
                stepId: AUTOMATION_STEP_ID,
                reason: 'The automation "test-automation" is not available.',
                now: LATER
            })
        );
        return toSaveData(review);
    };

    const rejectedAutomationReview = (): ReviewData => {
        const review = createRunningAutomationReview();
        expectOk(
            review.reject({
                stepId: AUTOMATION_STEP_ID,
                actor: automationActor,
                actorTeamIds: [],
                comment: "Does not meet the policy.",
                now: LATER
            })
        );
        return toSaveData(review);
    };

    const transitionResults = (data: ReviewData, viewer: ReviewViewer) => {
        const params = {
            stepId: Review.fromData(data).actionableStepId ?? data.steps[0].id,
            actor: viewer.actor,
            actorTeamIds: viewer.teamIds,
            now: LATER
        };
        return {
            canStart: Review.fromData(data).start(params).isOk(),
            canTakeOver: Review.fromData(data).takeOver(params).isOk(),
            canApprove: Review.fromData(data)
                .approve({ ...params, comment: null })
                .isOk(),
            canReject: Review.fromData(data)
                .reject({ ...params, comment: "Needs another pass." })
                .isOk()
        };
    };

    describe("flagsFor", () => {
        it("lets a candidate start an awaiting step", () => {
            expect(flagsOf(awaitingReview(), viewerOf(reviewer))).toEqual({
                ...NO_FLAGS,
                canStart: true
            });
        });

        it("lets the requester cancel, but not start, their own review", () => {
            expect(flagsOf(awaitingReview(), viewerOf(requester))).toEqual({
                ...NO_FLAGS,
                canCancel: true
            });
        });

        it("gives a user outside the step's teams nothing", () => {
            expect(flagsOf(awaitingReview(), outsiderOf())).toEqual(NO_FLAGS);
        });

        it("lets reassign holders cancel and reassign", () => {
            expect(flagsOf(awaitingReview(), outsiderOf(REASSIGN))).toEqual({
                ...NO_FLAGS,
                canCancel: true,
                canReassign: true
            });
        });

        it("treats full access like reassign", () => {
            expect(flagsOf(inReviewReview(), outsiderOf(FULL_ACCESS))).toEqual({
                ...NO_FLAGS,
                canCancel: true,
                canReassign: true
            });
        });

        it("lets the owner approve or reject, and another candidate take over", () => {
            const data = inReviewReview();

            expect(flagsOf(data, viewerOf(reviewer))).toEqual({
                ...NO_FLAGS,
                canApprove: true,
                canReject: true
            });
            expect(flagsOf(data, viewerOf(otherReviewer))).toEqual({
                ...NO_FLAGS,
                canTakeOver: true
            });
        });

        it("offers no take over or reassign on an AI step", () => {
            const data = aiOwnedReview();

            expect(flagsOf(data, viewerOf(otherReviewer, { permissions: REASSIGN }))).toEqual({
                ...NO_FLAGS,
                canCancel: true
            });
            expect(flagsOf(data, viewerOf(requester))).toEqual({
                ...NO_FLAGS,
                canCancel: true
            });
        });

        it("lets an AI owner decide, though it carries the requester's id", () => {
            const data = aiOwnedReview();

            expect(flagsOf(data, viewerOf(aiActor))).toEqual({
                ...NO_FLAGS,
                canApprove: true,
                canReject: true
            });
        });

        it("offers no step action while the next step is still pending", () => {
            expect(
                flagsOf(pendingNextStepReview(), viewerOf(reviewer, { permissions: REASSIGN }))
            ).toMatchObject({
                canStart: false,
                canTakeOver: false,
                canApprove: false,
                canReject: false,
                canCancel: true
            });
        });

        it("lets the requester restart a failed step, and cancel the review", () => {
            expect(flagsOf(failedReview(), viewerOf(requester))).toEqual({
                ...NO_FLAGS,
                canCancel: true,
                canRestart: true
            });
        });

        it("lets reassign holders and full access restart a failed step", () => {
            const expected = { ...NO_FLAGS, canCancel: true, canRestart: true };

            expect(flagsOf(failedReview(), outsiderOf(REASSIGN))).toEqual(expected);
            expect(flagsOf(failedReview(), outsiderOf(FULL_ACCESS))).toEqual(expected);
        });

        it("offers a failed step to nobody else, whatever their teams", () => {
            const data = failedReview();

            expect(flagsOf(data, viewerOf(reviewer))).toEqual(NO_FLAGS);
            expect(flagsOf(data, viewerOf(otherReviewer))).toEqual(NO_FLAGS);
            expect(flagsOf(data, outsiderOf())).toEqual(NO_FLAGS);
            expect(flagsOf(data, viewerOf(automationActor))).toEqual(NO_FLAGS);
            expect(flagsOf(data, viewerOf(aiActor))).toEqual(NO_FLAGS);
        });

        it("offers no start, take over, approve, reject or reassign on a failed step", () => {
            expect(
                flagsOf(failedReview(), viewerOf(requester, { permissions: FULL_ACCESS }))
            ).toEqual({ ...NO_FLAGS, canCancel: true, canRestart: true });
        });

        it("lets the requester restart a step that failed before it started", () => {
            expect(flagsOf(failedBeforeStartReview(), viewerOf(requester))).toEqual({
                ...NO_FLAGS,
                canCancel: true,
                canRestart: true
            });
        });

        it("offers no restart while the automation step is still running", () => {
            const data = runningAutomationReview();

            expect(flagsOf(data, viewerOf(requester))).toEqual({
                ...NO_FLAGS,
                canCancel: true
            });
            expect(flagsOf(data, outsiderOf(FULL_ACCESS)).canRestart).toBe(false);
        });

        it("never offers restart on a rejected step: reject is final", () => {
            const data = rejectedAutomationReview();

            expect(flagsOf(data, viewerOf(requester, { permissions: FULL_ACCESS }))).toEqual(
                NO_FLAGS
            );
        });

        it("offers no restart on a cancelled review with a failed step", () => {
            const review = createFailedAutomationReview();
            expectOk(review.cancel({ actor: requester, now: LATER }));
            const data = toSaveData(review);

            expect(flagsOf(data, viewerOf(requester, { permissions: FULL_ACCESS }))).toEqual(
                NO_FLAGS
            );
        });

        it("agrees with the restart check and the permission predicate for every viewer", () => {
            const reviews = [
                failedReview(),
                failedBeforeStartReview(),
                runningAutomationReview(),
                rejectedAutomationReview(),
                awaitingReview(),
                approvedReview(),
                cancelledReview()
            ];
            const viewers = [
                viewerOf(requester),
                viewerOf(reviewer),
                viewerOf(aiActor),
                viewerOf(automationActor),
                outsiderOf(REASSIGN),
                outsiderOf(FULL_ACCESS)
            ];

            for (const data of reviews) {
                const review = Review.fromData(data);
                for (const viewer of viewers) {
                    const stepId = review.actionableStepId;
                    const expected =
                        stepId !== null &&
                        review.checkRestart({ stepId }).isOk() &&
                        ReviewViewerPolicy.for(viewer).canRestart(data);
                    expect(flagsOf(data, viewer).canRestart).toBe(expected);
                }
            }
        });

        it.each([
            ["approved", approvedReview],
            ["rejected", rejectedReview],
            ["cancelled", cancelledReview]
        ])("offers nothing on a %s review, not even restart", (_state, createData) => {
            const data = createData();

            expect(flagsOf(data, viewerOf(requester, { permissions: FULL_ACCESS }))).toEqual(
                NO_FLAGS
            );
            expect(flagsOf(data, viewerOf(reviewer))).toEqual(NO_FLAGS);
        });

        it("agrees with the transitions for every review and viewer", () => {
            const reviews = [
                awaitingReview(),
                inReviewReview(),
                aiOwnedReview(),
                pendingNextStepReview(),
                approvedReview(),
                rejectedReview(),
                cancelledReview(),
                failedReview(),
                runningAutomationReview()
            ];
            const viewers = [
                viewerOf(requester),
                viewerOf(reviewer),
                viewerOf(otherReviewer),
                viewerOf(aiActor),
                viewerOf(automationActor),
                outsiderOf(FULL_ACCESS)
            ];

            for (const data of reviews) {
                for (const viewer of viewers) {
                    expect(flagsOf(data, viewer)).toMatchObject(transitionResults(data, viewer));
                }
            }
        });

        it("treats a review without a current step as having nothing to act on", () => {
            const approved = approvedReview();
            expect(Review.fromData(approved).actionableStepId).toBeNull();
            expect(flagsOf(approved, viewerOf(reviewer, { permissions: FULL_ACCESS }))).toEqual(
                NO_FLAGS
            );
        });

        it("keeps the current step after a cancel but offers no action on it", () => {
            const cancelled = cancelledReview();
            expect(Review.fromData(cancelled).actionableStepId).toBe("legal");
            expect(flagsOf(cancelled, viewerOf(reviewer, { permissions: FULL_ACCESS }))).toEqual(
                NO_FLAGS
            );
        });

        it("does not change the review it reads", () => {
            const data = inReviewReview();
            const copy = structuredClone(data);

            flagsOf(data, viewerOf(otherReviewer, { permissions: FULL_ACCESS }));

            expect(data).toEqual(copy);
        });
    });
});

describe("ReviewViewerPolicy: permissions", () => {
    const LATER = "2026-10-09T11:00:00.000Z";

    const NO_PERMISSIONS: WorkflowsPermissionSet = {
        fullAccess: false,
        editor: false,
        reassign: false
    };
    const EDITOR: WorkflowsPermissionSet = { fullAccess: false, editor: true, reassign: false };
    const REASSIGN: WorkflowsPermissionSet = { fullAccess: false, editor: false, reassign: true };
    const FULL_ACCESS: WorkflowsPermissionSet = { fullAccess: true, editor: true, reassign: true };

    const viewerOf = (
        actor: Actor,
        permissions: WorkflowsPermissionSet = NO_PERMISSIONS
    ): ReviewPermissionViewer => {
        return { actor, permissions };
    };

    const requestedReview = (): ReviewData => toSaveData(createRequestedReview());

    const cancelledReview = (): ReviewData => {
        const review = createStartedReview();
        expectOk(review.cancel({ actor: requester, now: LATER }));
        return toSaveData(review);
    };

    describe("canCancel", () => {
        it("lets the requesting user cancel", () => {
            expect(ReviewViewerPolicy.for(viewerOf(requester)).canCancel(requestedReview())).toBe(
                true
            );
        });

        it("lets reassign holders and full access cancel any review", () => {
            expect(
                ReviewViewerPolicy.for(viewerOf(reviewer, REASSIGN)).canCancel(requestedReview())
            ).toBe(true);
            expect(
                ReviewViewerPolicy.for(viewerOf(reviewer, FULL_ACCESS)).canCancel(requestedReview())
            ).toBe(true);
        });

        it("refuses other users, editors and AI actors carrying the requester's id", () => {
            expect(ReviewViewerPolicy.for(viewerOf(reviewer)).canCancel(requestedReview())).toBe(
                false
            );
            expect(
                ReviewViewerPolicy.for(viewerOf(reviewer, EDITOR)).canCancel(requestedReview())
            ).toBe(false);
            expect(ReviewViewerPolicy.for(viewerOf(aiActor)).canCancel(requestedReview())).toBe(
                false
            );
        });

        it("ignores the review state, which the engine reports", () => {
            expect(ReviewViewerPolicy.for(viewerOf(requester)).canCancel(cancelledReview())).toBe(
                true
            );
        });
    });

    describe("canReassign", () => {
        it("grants reassign only with reassign or full access", () => {
            expect(ReviewViewerPolicy.for(viewerOf(reviewer, REASSIGN)).canReassign()).toBe(true);
            expect(ReviewViewerPolicy.for(viewerOf(reviewer, FULL_ACCESS)).canReassign()).toBe(
                true
            );
            expect(ReviewViewerPolicy.for(viewerOf(reviewer, EDITOR)).canReassign()).toBe(false);
            expect(ReviewViewerPolicy.for(viewerOf(requester)).canReassign()).toBe(false);
        });
    });

    describe("canRestart", () => {
        const failedReview = (): ReviewData => toSaveData(createFailedAutomationReview());

        it("lets the requesting user restart", () => {
            expect(ReviewViewerPolicy.for(viewerOf(requester)).canRestart(failedReview())).toBe(
                true
            );
        });

        it("lets reassign holders and full access restart any review", () => {
            expect(
                ReviewViewerPolicy.for(viewerOf(reviewer, REASSIGN)).canRestart(failedReview())
            ).toBe(true);
            expect(
                ReviewViewerPolicy.for(viewerOf(reviewer, FULL_ACCESS)).canRestart(failedReview())
            ).toBe(true);
        });

        it("refuses other users, editors, and AI or automation actors carrying the requester's id", () => {
            expect(ReviewViewerPolicy.for(viewerOf(reviewer)).canRestart(failedReview())).toBe(
                false
            );
            expect(
                ReviewViewerPolicy.for(viewerOf(reviewer, EDITOR)).canRestart(failedReview())
            ).toBe(false);
            expect(ReviewViewerPolicy.for(viewerOf(aiActor)).canRestart(failedReview())).toBe(
                false
            );
            expect(
                ReviewViewerPolicy.for(viewerOf(automationActor)).canRestart(failedReview())
            ).toBe(false);
        });

        it("ignores the review state, which the engine reports", () => {
            const running = toSaveData(createRunningAutomationReview());

            expect(ReviewViewerPolicy.for(viewerOf(requester)).canRestart(running)).toBe(true);
            expect(ReviewViewerPolicy.for(viewerOf(requester)).canRestart(cancelledReview())).toBe(
                true
            );
        });

        it("does not change the review it reads", () => {
            const data = failedReview();
            const copy = structuredClone(data);

            ReviewViewerPolicy.for(viewerOf(requester)).canRestart(data);

            expect(data).toEqual(copy);
        });
    });
});

describe("ReviewViewerPolicy: step run access", () => {
    const NO_PERMISSIONS: WorkflowsPermissionSet = {
        fullAccess: false,
        editor: false,
        reassign: false
    };
    const EDITOR: WorkflowsPermissionSet = { fullAccess: false, editor: true, reassign: false };
    const REASSIGN: WorkflowsPermissionSet = { fullAccess: false, editor: false, reassign: true };
    const BOTH: WorkflowsPermissionSet = { fullAccess: false, editor: true, reassign: true };
    const FULL_ACCESS: WorkflowsPermissionSet = { fullAccess: true, editor: true, reassign: true };

    const viewerOf = (
        actor: Actor,
        permissions: WorkflowsPermissionSet = NO_PERMISSIONS
    ): ReviewPermissionViewer => {
        return { actor, permissions };
    };

    describe("canViewStepRun", () => {
        it("allows a viewer with editor, reassign, both or full access", () => {
            expect(ReviewViewerPolicy.for(viewerOf(reviewer, EDITOR)).canViewStepRun()).toBe(true);
            expect(ReviewViewerPolicy.for(viewerOf(reviewer, REASSIGN)).canViewStepRun()).toBe(
                true
            );
            expect(ReviewViewerPolicy.for(viewerOf(reviewer, BOTH)).canViewStepRun()).toBe(true);
            expect(ReviewViewerPolicy.for(viewerOf(reviewer, FULL_ACCESS)).canViewStepRun()).toBe(
                true
            );
        });

        it("refuses a viewer without either permission, the requester and an AI actor included", () => {
            expect(ReviewViewerPolicy.for(viewerOf(reviewer)).canViewStepRun()).toBe(false);
            expect(ReviewViewerPolicy.for(viewerOf(requester)).canViewStepRun()).toBe(false);
            expect(ReviewViewerPolicy.for(viewerOf(aiActor)).canViewStepRun()).toBe(false);
        });
    });
});
