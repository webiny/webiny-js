// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TargetReviewMessage } from "./TargetReviewMessage.js";
import type { ReviewMessageParams } from "./TargetReviewMessage.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createFlags } from "~/admin/review/testing/createFlags.js";
import { createReview } from "~/admin/review/testing/reviewFixtures.js";
import { createStep } from "~/admin/review/testing/createStep.js";
import { at } from "~/admin/review/testing/at.js";
import { createFailedAutomationStep } from "~/admin/review/testing/createAutomatedStep.js";
import { createRunningAiStep } from "~/admin/review/testing/createAutomatedStep.js";
import { createRunningAutomationStep } from "~/admin/review/testing/createAutomatedStep.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";

const LOCK_IN_REVIEW =
    "Editing, publishing and moving are locked while this revision is in review.";
const LOCK_IN_REVIEW_FORCE_PUBLISH =
    "Editing and moving are locked while this revision is in review.";
const LOCK_APPROVED =
    "Editing is locked. To make changes, create a new revision; it needs a new review.";
const LOCK_REJECTED =
    "This revision is locked. Create a new revision to fix it, then request a new review.";

const params = (overrides: Partial<ReviewMessageParams> = {}): ReviewMessageParams => {
    return {
        status: "active",
        failureKind: null,
        review: null,
        flags: null,
        isPublished: false,
        isUnpublished: false,
        isForcePublish: false,
        viewerTeamIds: [],
        ...overrides
    };
};

const inReview = (owner = createActor({ id: "user-2", displayName: "Luka Perić" })) => {
    return createReview({
        currentStepId: "step-2",
        currentStepState: StepState.InReview,
        currentOwnerId: owner.id,
        steps: [
            createStep({ id: "step-1", title: "Editorial check", state: StepState.Approved }),
            createStep({
                id: "step-2",
                title: "Legal sign-off",
                state: StepState.InReview,
                owner
            })
        ]
    });
};

describe("TargetReviewMessage.of", () => {
    it("explains the loading state", () => {
        expect(TargetReviewMessage.of(params({ status: "loading" }))).toEqual({
            message: "Loading review status…",
            lockText: null
        });
    });

    it("explains a failed load", () => {
        expect(TargetReviewMessage.of(params({ status: "failed", failureKind: "error" }))).toEqual({
            message: "Could not load the review status",
            lockText: "Editing and publishing are unavailable until it loads."
        });
    });

    it("explains a read without access and hides the lock text", () => {
        expect(
            TargetReviewMessage.of(params({ status: "failed", failureKind: "noAccess" }))
        ).toEqual({
            message:
                "You don't have access to this content or its review. Ask an administrator if you need it.",
            lockText: null
        });
    });

    it("has no text without a workflow", () => {
        expect(TargetReviewMessage.of(params({ status: "noWorkflow" }))).toEqual({
            message: "",
            lockText: null
        });
    });

    it("asks for a review when there is none", () => {
        expect(TargetReviewMessage.of(params({ status: "none" }))).toEqual({
            message: "This content needs a review before it can be published.",
            lockText: "Publishing needs an approved review."
        });
    });

    it("tells a user who can force publish that no approved review is needed", () => {
        expect(TargetReviewMessage.of(params({ status: "none", isForcePublish: true }))).toEqual({
            message: "This content needs a review before it can be published.",
            lockText: "You can force publish without an approved review."
        });
    });

    it("drops publishing from the in-review lock text of a user who can force publish", () => {
        const review = inReview();
        expect(TargetReviewMessage.of(params({ review, isForcePublish: true })).lockText).toBe(
            LOCK_IN_REVIEW_FORCE_PUBLISH
        );
        expect(TargetReviewMessage.of(params({ review })).lockText).toBe(LOCK_IN_REVIEW);
    });

    it("explains a revision published without a review", () => {
        expect(TargetReviewMessage.of(params({ status: "none", isPublished: true }))).toEqual({
            message: "This revision was published without a review.",
            lockText: "Create a new revision to change it."
        });
    });

    it("names the team pools of a step that waits for someone to start it", () => {
        const review = createReview({
            currentStepState: StepState.Awaiting,
            steps: [
                createStep({
                    state: StepState.Awaiting,
                    candidateTeams: [
                        { id: "t1", name: "Marketing" },
                        { id: "t2", name: "Compliance" }
                    ]
                })
            ]
        });
        expect(TargetReviewMessage.of(params({ review, flags: createFlags() }))).toEqual({
            message: "Waiting in the Marketing, Compliance team pool.",
            lockText: LOCK_IN_REVIEW
        });
    });

    it("names the viewer's own teams among the step's teams joined with 'and' (QBZ-25, R232)", () => {
        const review = createReview({
            currentStepState: StepState.Awaiting,
            steps: [
                createStep({
                    state: StepState.Awaiting,
                    candidateTeams: [
                        { id: "t1", name: "Marketing" },
                        { id: "t2", name: "Legal" },
                        { id: "t3", name: "Compliance" }
                    ]
                })
            ]
        });
        const result = TargetReviewMessage.of(
            params({ review, flags: createFlags(), viewerTeamIds: ["t1", "t3"] })
        );
        expect(result.message).toBe("Waiting in the Marketing and Compliance team pool.");
    });

    it("names all the step's teams for a viewer outside them", () => {
        const review = createReview({
            currentStepState: StepState.Awaiting,
            steps: [
                createStep({
                    state: StepState.Awaiting,
                    candidateTeams: [
                        { id: "t1", name: "Marketing" },
                        { id: "t2", name: "Legal" }
                    ]
                })
            ]
        });
        const result = TargetReviewMessage.of(
            params({ review, flags: createFlags(), viewerTeamIds: ["other"] })
        );
        expect(result.message).toBe("Waiting in the Marketing, Legal team pool.");
    });

    it("does not invent a team name when none resolved", () => {
        const review = createReview();
        const result = TargetReviewMessage.of(params({ review, flags: createFlags() }));
        expect(result.message).toBe("Waiting in the team pool.");
    });

    it("tells the owner that they are reviewing", () => {
        const flags = createFlags({ canApprove: true, canReject: true });
        const message = TargetReviewMessage.of(params({ review: inReview(), flags }));
        expect(message).toEqual({
            message: "You are reviewing this step.",
            lockText: LOCK_IN_REVIEW
        });
    });

    it("names someone else who is reviewing this step.", () => {
        const message = TargetReviewMessage.of(
            params({ review: inReview(), flags: createFlags() })
        );
        expect(message.message).toBe("Luka Perić is reviewing this step.");
    });

    it("reads '{Step} failed.' for a failed step without a reason (R263, R264)", () => {
        const owner = createActor({ type: "automation", displayName: "Send webhook" });
        const review = createReview({
            currentStepId: "step-1",
            currentStepState: StepState.Failed,
            steps: [createStep({ title: "Notify web team", state: StepState.Failed, owner })]
        });
        const result = TargetReviewMessage.of(params({ review, flags: createFlags() }));
        expect(result).toEqual({ message: "Notify web team failed.", lockText: LOCK_IN_REVIEW });
    });

    it("reads approved and published", () => {
        const review = createReview({
            state: ReviewState.Approved,
            currentStepId: null,
            currentStepState: null,
            steps: [createStep({ state: StepState.Approved })]
        });
        expect(TargetReviewMessage.of(params({ review, isPublished: true }))).toEqual({
            message: "Approved and published",
            lockText: LOCK_APPROVED
        });
    });

    it("reads approved and unpublished only for a revision that was published before (R-h)", () => {
        const review = createReview({
            state: ReviewState.Approved,
            currentStepId: null,
            currentStepState: null,
            steps: [createStep({ state: StepState.Approved })]
        });
        const result = TargetReviewMessage.of(
            params({ review, isPublished: false, isUnpublished: true })
        );
        expect(result).toEqual({
            message: "Approved and unpublished. Publishing again needs no new review.",
            lockText: LOCK_APPROVED
        });
    });

    it("reads approved, ready to publish for a revision that was never published", () => {
        const review = createReview({
            state: ReviewState.Approved,
            currentStepId: null,
            currentStepState: null,
            steps: [createStep({ state: StepState.Approved })]
        });
        expect(TargetReviewMessage.of(params({ review }))).toEqual({
            message: "Every step approved. Ready to publish.",
            lockText: LOCK_APPROVED
        });
    });

    it("reads a rejection with the comment", () => {
        const review = createReview({
            state: ReviewState.Rejected,
            currentStepId: "step-1",
            currentStepState: StepState.Rejected,
            steps: [
                createStep({
                    title: "Legal sign-off",
                    state: StepState.Rejected,
                    owner: createActor({ id: "user-2", displayName: "Ana Legal" }),
                    comment: "Missing the disclaimer."
                })
            ]
        });
        expect(TargetReviewMessage.of(params({ review }))).toEqual({
            message: "Rejected at Legal sign-off: “Missing the disclaimer.”",
            lockText: LOCK_REJECTED
        });
    });

    it("reads a rejection without a comment", () => {
        const review = createReview({
            state: ReviewState.Rejected,
            currentStepId: "step-1",
            currentStepState: StepState.Rejected,
            steps: [
                createStep({
                    title: "AI tone check",
                    state: StepState.Rejected,
                    owner: createActor({ type: "ai", displayName: "gpt-model-9" })
                })
            ]
        });
        expect(TargetReviewMessage.of(params({ review })).message).toBe(
            "Rejected at AI tone check."
        );
    });
});

describe("TargetReviewMessage.of, running and failed steps (R263)", () => {
    const reviewWith = (step: ReturnType<typeof createStep>) => {
        return createReview({
            currentStepId: step.id,
            currentStepState: step.state,
            steps: [step]
        });
    };

    it("reads '{Step} is running.' for a running AI step and keeps the lock text", () => {
        const review = reviewWith(createRunningAiStep());

        const result = TargetReviewMessage.of(params({ review, flags: createFlags() }));

        expect(result).toEqual({
            message: "AI tone check is running.",
            lockText: LOCK_IN_REVIEW
        });
    });

    it("reads the same for a running automation step", () => {
        const review = reviewWith(createRunningAutomationStep({ startedOn: at(9, 5) }));

        const result = TargetReviewMessage.of(params({ review, flags: createFlags() }));

        expect(result.message).toBe("Notify web team is running.");
    });

    it("keeps the running message even when the viewer flags allow an approval", () => {
        const review = reviewWith(createRunningAiStep());
        const flags = createFlags({ canApprove: true });

        const result = TargetReviewMessage.of(params({ review, flags }));

        expect(result.message).toBe("AI tone check is running.");
    });

    it("falls back to '{Step} is reviewing' for a running step without a start time", () => {
        const review = reviewWith(createRunningAiStep({ startedOn: null }));

        const result = TargetReviewMessage.of(params({ review, flags: createFlags() }));

        expect(result.message).toBe("AI tone check is reviewing this step.");
    });

    it("names a running AI step by its title, never by the model", () => {
        const owner = createActor({ type: "ai", id: "user-1", displayName: "gpt-model-9" });
        const review = reviewWith(createRunningAiStep({ owner, startedOn: at(9, 5) }));

        const result = TargetReviewMessage.of(params({ review, flags: createFlags() }));

        expect(result.message).toBe("AI tone check is running.");
        expect(result.message).not.toContain("gpt-model-9");
    });

    it("reads '{Step} failed: {reason}' with the step comment as the reason", () => {
        const review = reviewWith(createFailedAutomationStep());

        const result = TargetReviewMessage.of(params({ review, flags: createFlags() }));

        expect(result).toEqual({
            message: "Notify web team failed: Webhook returned 503 Service Unavailable",
            lockText: LOCK_IN_REVIEW
        });
    });

    it("reads '{Step} failed.' for a blank reason", () => {
        const review = reviewWith(createFailedAutomationStep({ comment: "  " }));

        const result = TargetReviewMessage.of(params({ review, flags: createFlags() }));

        expect(result.message).toBe("Notify web team failed.");
    });

    it("leaves the message of a step a person reviews unchanged", () => {
        const step = createStep({
            title: "Legal sign-off",
            state: StepState.InReview,
            owner: createActor({ id: "user-2", displayName: "Luka Perić" }),
            startedOn: at(14, 20)
        });

        const result = TargetReviewMessage.of(
            params({ review: reviewWith(step), flags: createFlags() })
        );

        expect(result.message).toBe("Luka Perić is reviewing this step.");
    });
});
