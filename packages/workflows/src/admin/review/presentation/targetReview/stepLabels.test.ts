// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TargetReviewFacts } from "~/admin/review/presentation/targetReview/TargetReviewFacts.js";
import { TargetReviewStep } from "~/admin/review/presentation/targetReview/TargetReviewStep.js";
import { ReviewStateTag } from "~/admin/review/presentation/targetReview/ReviewStateTag.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createReview } from "~/admin/review/testing/reviewFixtures.js";
import { createStep } from "~/admin/review/testing/createStep.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";

describe("TargetReviewStep.ownerLabel", () => {
    it("names a user", () => {
        const step = createStep({ owner: createActor({ displayName: "Luka Perić" }) });
        expect(TargetReviewStep.ownerLabel(step)).toBe("Luka Perić");
    });

    it("names a user with a blank name 'A user'", () => {
        const step = createStep({ owner: createActor({ displayName: "  " }) });
        expect(TargetReviewStep.ownerLabel(step)).toBe("A user");
    });

    it("names an AI or automation owner by the step title (QBZ-79)", () => {
        const ai = createStep({
            title: "AI tone check",
            owner: createActor({ type: "ai", displayName: "gpt-model-9" })
        });
        const automation = createStep({
            title: "Notify web team",
            owner: createActor({ type: "automation", displayName: "Send webhook" })
        });
        expect(TargetReviewStep.ownerLabel(ai)).toBe("AI tone check");
        expect(TargetReviewStep.ownerLabel(automation)).toBe("Notify web team");
    });

    it("names the team pool with the candidate team names (R232)", () => {
        const step = createStep({
            state: StepState.Awaiting,
            candidateTeams: [
                { id: "t1", name: "Marketing" },
                { id: "t2", name: "Legal" }
            ]
        });
        expect(TargetReviewStep.ownerLabel(step)).toBe("Team pool (Marketing, Legal)");
    });

    it("names the team pool without a team name when none resolved", () => {
        const step = createStep({ state: StepState.Awaiting });
        expect(TargetReviewStep.ownerLabel(step)).toBe("Team pool");
    });

    it("says a pending step is not reached yet", () => {
        const step = createStep({ state: StepState.Pending });
        expect(TargetReviewStep.ownerLabel(step)).toBe("Not reached yet");
    });
});

describe("TargetReviewStep.rejectionText", () => {
    it("quotes the comment", () => {
        const step = createStep({ title: "Legal sign-off", comment: "Missing the disclaimer." });
        expect(TargetReviewStep.rejectionText(step)).toBe(
            "Rejected at Legal sign-off: “Missing the disclaimer.”"
        );
    });

    it("omits the colon part without a comment and never says 'by'", () => {
        const none = createStep({ title: "Legal sign-off", comment: null });
        const blank = createStep({ title: "Legal sign-off", comment: "   " });
        expect(TargetReviewStep.rejectionText(none)).toBe("Rejected at Legal sign-off.");
        expect(TargetReviewStep.rejectionText(blank)).toBe("Rejected at Legal sign-off.");
    });

    it("shows a long comment in full", () => {
        const comment = "x".repeat(300);
        const step = createStep({ title: "Legal", comment });
        expect(TargetReviewStep.rejectionText(step)).toBe(`Rejected at Legal: “${comment}”`);
    });
});

const ALL_STEP_STATES = [
    StepState.Pending,
    StepState.Awaiting,
    StepState.InReview,
    StepState.Approved,
    StepState.Rejected,
    StepState.Failed
];

describe("tags", () => {
    it("tags the review state (QBZ-52)", () => {
        expect(ReviewStateTag.forReview(ReviewState.InProgress)).toBeNull();
        expect(ReviewStateTag.forReview(ReviewState.Cancelled)).toBeNull();
        expect(ReviewStateTag.forReview(ReviewState.Approved)).toEqual({
            label: "Approved",
            variant: "success-light"
        });
        expect(ReviewStateTag.forReview(ReviewState.Rejected)).toEqual({
            label: "Rejected",
            variant: "destructive"
        });
    });

    it("makes only the failed step state light red, with the sync_problem icon (R239, Q24, R263)", () => {
        expect(ReviewStateTag.forStep(StepState.Failed)).toEqual({
            label: "Failed",
            variant: "destructive-light",
            icon: "sync_problem"
        });
        expect(ReviewStateTag.forStep(StepState.Rejected).variant).toBe("destructive");
        expect(ReviewStateTag.forStep(StepState.Awaiting).variant).toBe("warning-light");
        const others = ALL_STEP_STATES.filter(state => state !== StepState.Failed);
        const variants = others.map(state => ReviewStateTag.forStep(state).variant);
        expect(variants).not.toContain("destructive-light");
    });

    it("tags all six step states with distinct labels", () => {
        const labels = ALL_STEP_STATES.map(state => ReviewStateTag.forStep(state).label);
        expect(labels).toEqual([
            "Pending",
            "Awaiting",
            "In review",
            "Approved",
            "Rejected",
            "Failed"
        ]);
    });

    it("gives the six step states distinct variants", () => {
        const variants = ALL_STEP_STATES.map(state => ReviewStateTag.forStep(state).variant);
        expect(new Set(variants).size).toBe(6);
    });
});

describe("TargetReviewFacts.progress", () => {
    it("counts the approved steps and all steps", () => {
        const review = createReview({
            steps: [
                createStep({ id: "a", state: StepState.Approved }),
                createStep({ id: "b", state: StepState.Awaiting }),
                createStep({ id: "c", state: StepState.Pending })
            ]
        });
        expect(TargetReviewFacts.progress(review)).toEqual({ approved: 1, total: 3 });
    });
});

describe("TargetReviewFacts.displayStep", () => {
    it("describes the current step", () => {
        const review = createReview({
            currentStepId: "b",
            steps: [createStep({ id: "a" }), createStep({ id: "b" }), createStep({ id: "c" })]
        });
        const display = TargetReviewFacts.displayStep(review);
        expect(display?.step.id).toBe("b");
        expect(display?.index).toBe(1);
        expect(display?.total).toBe(3);
    });

    it("describes the rejecting step of a rejected review without a current step", () => {
        const review = createReview({
            state: ReviewState.Rejected,
            currentStepId: null,
            steps: [
                createStep({ id: "a", state: StepState.Approved }),
                createStep({ id: "b", state: StepState.Rejected }),
                createStep({ id: "c", state: StepState.Pending })
            ]
        });
        expect(TargetReviewFacts.displayStep(review)?.step.id).toBe("b");
    });

    it("describes the last step of an approved review", () => {
        const review = createReview({
            state: ReviewState.Approved,
            currentStepId: null,
            steps: [
                createStep({ id: "a", state: StepState.Approved }),
                createStep({ id: "b", state: StepState.Approved })
            ]
        });
        expect(TargetReviewFacts.displayStep(review)?.step.id).toBe("b");
    });

    it("returns null for a review without steps", () => {
        const review = createReview({ steps: [], currentStepId: null });
        expect(TargetReviewFacts.displayStep(review)).toBeNull();
    });
});

describe("TargetReviewFacts.kind", () => {
    it("is none unless the status is active", () => {
        const review = createReview({ state: ReviewState.Approved });
        expect(TargetReviewFacts.kind("none", review)).toBe("none");
        expect(TargetReviewFacts.kind("noWorkflow", null)).toBe("none");
        expect(TargetReviewFacts.kind("loading", null)).toBe("none");
        expect(TargetReviewFacts.kind("failed", null)).toBe("none");
        expect(TargetReviewFacts.kind("active", null)).toBe("none");
    });

    it("maps the review state and reads a cancelled review as none (D75)", () => {
        const inProgress = createReview({ state: ReviewState.InProgress });
        const approved = createReview({ state: ReviewState.Approved });
        const rejected = createReview({ state: ReviewState.Rejected });
        const cancelled = createReview({ state: ReviewState.Cancelled });
        expect(TargetReviewFacts.kind("active", inProgress)).toBe("inProgress");
        expect(TargetReviewFacts.kind("active", approved)).toBe("approved");
        expect(TargetReviewFacts.kind("active", rejected)).toBe("rejected");
        expect(TargetReviewFacts.kind("active", cancelled)).toBe("none");
    });
});
