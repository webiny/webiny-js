// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TargetReviewStep } from "~/admin/review/presentation/targetReview/TargetReviewStep.js";
import { ReviewStateTag } from "~/admin/review/presentation/targetReview/ReviewStateTag.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createStep } from "~/admin/review/testing/createStep.js";
import { at } from "~/admin/review/testing/at.js";
import { createFailedAutomationStep } from "~/admin/review/testing/createAutomatedStep.js";
import { createRunningAiStep } from "~/admin/review/testing/createAutomatedStep.js";
import { createRunningAutomationStep } from "~/admin/review/testing/createAutomatedStep.js";
import { StepState } from "~/shared/review/StepState.js";

const LUKA = createActor({ id: "user-2", displayName: "Luka Perić" });

describe("TargetReviewStep.startedAt", () => {
    it("formats the start of the attempt as hh:mm", () => {
        expect(TargetReviewStep.of(createRunningAiStep()).startedAt()).toBe("14:20");
    });

    it("is null without a start time", () => {
        expect(
            TargetReviewStep.of(createRunningAiStep({ startedOn: null })).startedAt()
        ).toBeNull();
    });

    it("is null for an unparsable start time", () => {
        expect(
            TargetReviewStep.of(createRunningAiStep({ startedOn: "not a date" })).startedAt()
        ).toBeNull();
    });
});

describe("TargetReviewStep.runMessage", () => {
    it("reads '{Step} is running.' for a running AI step", () => {
        expect(TargetReviewStep.of(createRunningAiStep()).runMessage()).toBe(
            "AI tone check is running."
        );
    });

    it("reads the same for a running automation step", () => {
        const step = createRunningAutomationStep();
        expect(TargetReviewStep.of(step).runMessage()).toBe("Notify web team is running.");
    });

    it("is null for a running step without a usable start time", () => {
        expect(
            TargetReviewStep.of(createRunningAiStep({ startedOn: null })).runMessage()
        ).toBeNull();
        expect(
            TargetReviewStep.of(createRunningAiStep({ startedOn: "not a date" })).runMessage()
        ).toBeNull();
    });

    it("reads '{Step} failed: {reason}' for a failed step", () => {
        expect(TargetReviewStep.of(createFailedAutomationStep()).runMessage()).toBe(
            "Notify web team failed: Webhook returned 503 Service Unavailable"
        );
    });

    it("trims the reason", () => {
        expect(
            TargetReviewStep.of(
                createFailedAutomationStep({ comment: "  Provider unavailable.  " })
            ).runMessage()
        ).toBe("Notify web team failed: Provider unavailable.");
    });

    it("reads '{Step} failed.' for a failed step without a reason", () => {
        expect(
            TargetReviewStep.of(createFailedAutomationStep({ comment: null })).runMessage()
        ).toBe("Notify web team failed.");
        expect(
            TargetReviewStep.of(createFailedAutomationStep({ comment: "   " })).runMessage()
        ).toBe("Notify web team failed.");
    });

    it("is null for a step a person reviews, and for steps that are neither running nor failed", () => {
        const person = createStep({
            state: StepState.InReview,
            owner: LUKA,
            startedOn: at(14, 20)
        });
        expect(TargetReviewStep.of(person).runMessage()).toBeNull();
        expect(
            TargetReviewStep.of(createRunningAiStep({ state: StepState.Approved })).runMessage()
        ).toBeNull();
        expect(
            TargetReviewStep.of(
                createRunningAiStep({ state: StepState.Awaiting, owner: null })
            ).runMessage()
        ).toBeNull();
        expect(
            TargetReviewStep.of(
                createRunningAiStep({ state: StepState.Pending, owner: null })
            ).runMessage()
        ).toBeNull();
    });
});

describe("TargetReviewStep.tagTooltip", () => {
    it("explains a running step", () => {
        expect(TargetReviewStep.of(createRunningAiStep()).tagTooltip()).toBe(
            "AI tone check is running since 14:20."
        );
    });

    it("explains a failed step", () => {
        expect(TargetReviewStep.of(createFailedAutomationStep()).tagTooltip()).toBe(
            "Notify web team failed. The requester or an operator can restart it."
        );
    });

    it("explains a failed step without a reason the same way", () => {
        expect(
            TargetReviewStep.of(createFailedAutomationStep({ comment: null })).tagTooltip()
        ).toBe("Notify web team failed. The requester or an operator can restart it.");
    });

    it("is null for every other step and for a running step without a start time", () => {
        const person = createStep({
            state: StepState.InReview,
            owner: LUKA,
            startedOn: at(14, 20)
        });
        expect(TargetReviewStep.of(person).tagTooltip()).toBeNull();
        expect(
            TargetReviewStep.of(createRunningAiStep({ state: StepState.Approved })).tagTooltip()
        ).toBeNull();
        expect(
            TargetReviewStep.of(createRunningAiStep({ startedOn: null })).tagTooltip()
        ).toBeNull();
    });
});

describe("ReviewStateTag.forStep with running", () => {
    it("is 'Running' with the progress_activity icon for a running in-review step", () => {
        expect(ReviewStateTag.forStep(StepState.InReview, true)).toEqual({
            label: "Running",
            variant: "accent-light",
            icon: "progress_activity"
        });
    });

    it("gives 'In review' the rate_review icon for a step a person reviews", () => {
        expect(ReviewStateTag.forStep(StepState.InReview, false)).toEqual({
            label: "In review",
            variant: "accent-light",
            icon: "rate_review"
        });
        expect(ReviewStateTag.forStep(StepState.InReview)).toEqual({
            label: "In review",
            variant: "accent-light",
            icon: "rate_review"
        });
    });

    it("ignores running for every other state and keeps Failed with sync_problem", () => {
        expect(ReviewStateTag.forStep(StepState.Failed, true)).toEqual({
            label: "Failed",
            variant: "destructive-light",
            icon: "sync_problem"
        });
        expect(ReviewStateTag.forStep(StepState.Approved, true)).toEqual({
            label: "Approved",
            variant: "success-light"
        });
    });
});
