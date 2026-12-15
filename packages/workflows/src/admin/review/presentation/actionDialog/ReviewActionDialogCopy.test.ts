// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewActionDialogCopy } from "./ReviewActionDialogCopy.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createReview } from "~/admin/review/testing/reviewFixtures.js";
import { createStep } from "~/admin/review/testing/createStep.js";
import { at } from "~/admin/review/testing/at.js";
import type { ReviewStep } from "~/admin/review/domain/types.js";
import { StepState } from "~/shared/review/StepState.js";

const FAILED_AT = at(10, 20);
const SUFFIX = "Restarting runs the step again from the start.";
const AI = createActor({ type: "ai" });

const failedStep = (overrides: Partial<ReviewStep> = {}): ReviewStep => {
    return createStep({
        id: "step-1",
        title: "AI tone check",
        type: "ai",
        state: StepState.Failed,
        owner: AI,
        comment: "Provider unavailable: request timed out after 60 s",
        finishedOn: FAILED_AT,
        ...overrides
    });
};

const restartCopy = (step: ReviewStep) => {
    const review = createReview({ currentStepId: step.id, steps: [step] });
    return ReviewActionDialogCopy.of({
        kind: "restart",
        review,
        stepId: step.id,
        comment: "",
        context: "editor",
        touched: false
    });
};

describe("ReviewActionDialogCopy.of: restart (R266, R264)", () => {
    it("shows the title, the buttons and no comment field", () => {
        const copy = restartCopy(failedStep());

        expect(copy.title).toBe("Restart “AI tone check”?");
        expect(copy.confirmLabel).toBe("Restart");
        expect(copy.cancelLabel).toBe("Cancel");
        expect(copy.showComment).toBe(false);
        expect(copy.showNotify).toBe(false);
        expect(copy.canSubmit).toBe(true);
    });

    it("names the end of the last attempt and the reason", () => {
        expect(restartCopy(failedStep()).body).toBe(
            `Last attempt failed at 10:20: Provider unavailable: request timed out after 60 s. ${SUFFIX}`
        );
    });

    it("uses the list text without a time when the step has no end time", () => {
        const copy = restartCopy(failedStep({ finishedOn: null }));

        expect(copy.body).toBe(
            `Last attempt failed: Provider unavailable: request timed out after 60 s. ${SUFFIX}`
        );
    });

    it("uses the time-only text without a reason (R264)", () => {
        expect(restartCopy(failedStep({ comment: null })).body).toBe(
            `Last attempt failed at 10:20. ${SUFFIX}`
        );
    });

    it("treats a blank reason as none", () => {
        expect(restartCopy(failedStep({ comment: "   " })).body).toBe(
            `Last attempt failed at 10:20. ${SUFFIX}`
        );
    });

    it("uses the derived text with neither a time nor a reason", () => {
        const copy = restartCopy(failedStep({ comment: null, finishedOn: null }));

        expect(copy.body).toBe(`Last attempt failed. ${SUFFIX}`);
    });

    it("strips one trailing period of the reason before the sentence break", () => {
        const withTime = restartCopy(failedStep({ comment: "The automation failed." }));
        const withoutTime = restartCopy(
            failedStep({ comment: "The automation failed.", finishedOn: null })
        );

        expect(withTime.body).toBe(
            `Last attempt failed at 10:20: The automation failed. ${SUFFIX}`
        );
        expect(withoutTime.body).toBe(`Last attempt failed: The automation failed. ${SUFFIX}`);
    });

    it("leaves a reason without a trailing period unchanged", () => {
        const copy = restartCopy(failedStep({ comment: "The automation failed" }));

        expect(copy.body).toBe(`Last attempt failed at 10:20: The automation failed. ${SUFFIX}`);
    });

    it("trims the reason", () => {
        const copy = restartCopy(failedStep({ comment: "  The webhook returned 503  " }));

        expect(copy.body).toBe(`Last attempt failed at 10:20: The webhook returned 503. ${SUFFIX}`);
    });
});

describe("ReviewActionDialogCopy.of: cancel (design 4c, frame 23)", () => {
    const cancelBody = (steps: ReviewStep[], currentStepId: string | null): string => {
        const review = createReview({ title: "Summer launch", currentStepId, steps });
        return ReviewActionDialogCopy.of({
            kind: "cancel",
            review,
            stepId: null,
            comment: "",
            context: "editor",
            touched: false
        }).body;
    };
    const BASE =
        "Review progress on “Summer launch” is lost and editing is unlocked for the requester.";

    it("keeps the 8a text for a person's step", () => {
        const step = createStep({
            state: StepState.InReview,
            owner: createActor({ type: "user" })
        });

        expect(cancelBody([step], "step-1")).toBe(BASE);
    });

    it("tells that a running AI step will be stopped", () => {
        const step = failedStep({
            state: StepState.InReview,
            comment: null,
            finishedOn: null
        });

        expect(cancelBody([step], "step-1")).toBe(
            `${BASE} AI tone check is running and will be stopped.`
        );
    });

    it("tells that a running automation will be stopped", () => {
        const step = failedStep({
            title: "Notify web team",
            type: "automation",
            state: StepState.InReview,
            owner: createActor({ type: "automation" })
        });

        expect(cancelBody([step], "step-1")).toBe(
            `${BASE} Notify web team is running and will be stopped.`
        );
    });

    it("keeps the 8a text for a failed step, which is not running", () => {
        expect(cancelBody([failedStep()], "step-1")).toBe(BASE);
    });

    it("keeps the 8a text when the review has no current step", () => {
        expect(cancelBody([failedStep()], null)).toBe(BASE);
    });

    it("looks at the current step only", () => {
        const running = failedStep({
            id: "step-2",
            state: StepState.InReview,
            owner: createActor({ type: "ai" })
        });
        const approved = createStep({ id: "step-1", state: StepState.Approved });

        expect(cancelBody([approved, running], "step-1")).toBe(BASE);
        expect(cancelBody([approved, running], "step-2")).toContain(
            "is running and will be stopped."
        );
    });
});

describe("ReviewActionDialogCopy.of: confirm button variant (C5)", () => {
    it.each([
        ["reject", "primary"],
        ["cancel", "destructive"],
        ["approve", "primary"],
        ["start", "primary"],
        ["takeOver", "primary"],
        ["restart", "primary"]
    ] as const)("uses the %s confirm as %s", (kind, variant) => {
        const step = createStep({ id: "step-1", title: "Legal sign-off" });
        const review = createReview({ currentStepId: step.id, steps: [step] });
        const copy = ReviewActionDialogCopy.of({
            kind,
            review,
            stepId: step.id,
            comment: "",
            context: "editor",
            touched: false
        });

        expect(copy.confirmVariant).toBe(variant);
    });

    it("gives the approve confirm the check icon and no other confirm an icon", () => {
        const kinds = ["approve", "reject", "cancel", "start", "takeOver", "restart"] as const;
        const icons = kinds.map(kind => {
            const step = createStep({ id: "step-1", title: "Legal sign-off" });
            const review = createReview({ currentStepId: step.id, steps: [step] });
            return ReviewActionDialogCopy.of({
                kind,
                review,
                stepId: step.id,
                comment: "",
                context: "editor",
                touched: false
            }).confirmIcon;
        });

        expect(icons).toEqual(["check", null, null, null, null, null]);
    });
});

describe("ReviewActionDialogCopy.of: comment hints and reject validation (AD1, AD2)", () => {
    const copyOf = (kind: "approve" | "reject", comment: string, touched: boolean) => {
        const step = createStep({ id: "step-1", title: "Legal sign-off" });
        const review = createReview({ currentStepId: step.id, steps: [step] });
        return ReviewActionDialogCopy.of({
            kind,
            review,
            stepId: step.id,
            comment,
            context: "editor",
            touched
        });
    };

    it("shows the approve description, placeholder and hint, optional, without a note", () => {
        const copy = copyOf("approve", "", false);

        expect(copy.title).toBe("Approve “Legal sign-off”?");
        expect(copy.description).toBe("The review moves on to the next step.");
        expect(copy.commentLabel).toBe("Comment");
        expect(copy.commentDescription).toBe("(optional)");
        expect(copy.commentRequired).toBe(false);
        expect(copy.commentPlaceholder).toBe("Anything the author should know");
        expect(copy.commentNote).toBeNull();
        expect(copy.commentCounter).toBeNull();
    });

    it("shows the reject counter without an error before the first edit", () => {
        const copy = copyOf("reject", "abc", false);

        expect(copy.title).toBe("Reject “Legal sign-off”?");
        expect(copy.body).toBe(
            "Rejection is final for this revision. The author creates a new revision to fix it and requests a new review."
        );
        expect(copy.commentLabel).toBe("Reason");
        expect(copy.commentRequired).toBe(true);
        expect(copy.commentPlaceholder).toBe("");
        expect(copy.commentNote).toBeNull();
        expect(copy.commentCounter).toBe("3 / 10 min.");
        expect(copy.commentError).toBeNull();
    });

    it("turns the reject hint into an error after the first edit", () => {
        const copy = copyOf("reject", "12345678", true);

        expect(copy.commentError).toBe("Use at least 10 characters.");
        expect(copy.commentCounter).toBe("8 / 10 min.");
    });

    it("shows no error once the reject comment is long enough", () => {
        const copy = copyOf("reject", "1234567890", true);

        expect(copy.commentError).toBeNull();
        expect(copy.canSubmit).toBe(true);
    });
});

describe("ReviewActionDialogCopy.of: list and editor wording (AD3, AD4)", () => {
    const ivan = createActor({ id: "user-9", type: "user", displayName: "Ivan Horvat" });
    const bodyOf = (kind: "start" | "takeOver", context: "list" | "editor"): string => {
        const step = createStep({
            id: "step-1",
            title: "Editorial check",
            state: StepState.InReview,
            owner: ivan
        });
        const review = createReview({
            title: "Summer launch",
            currentStepId: step.id,
            steps: [step]
        });
        return ReviewActionDialogCopy.of({
            kind,
            review,
            stepId: step.id,
            comment: "",
            context,
            touched: false
        }).body;
    };

    it("names the review in the list start text only", () => {
        expect(bodyOf("start", "list")).toBe(
            "You become the owner of this step on “Summer launch” and it leaves the team pool."
        );
        expect(bodyOf("start", "editor")).toBe(
            "You become the owner of this step and it leaves the team pool."
        );
    });

    it("words the take over text for the list and the editor", () => {
        expect(bodyOf("takeOver", "list")).toBe(
            "Ivan Horvat is reviewing “Editorial check” on “Summer launch”. If you take over, you become the owner."
        );
        expect(bodyOf("takeOver", "editor")).toBe(
            "Ivan Horvat is reviewing “Editorial check”. If you take over, you become the owner and Ivan no longer reviews it."
        );
    });

    it("names the review in the cancel text of the list and the editor, with the running suffix", () => {
        const idle = createStep({ id: "step-1", state: StepState.InReview });
        const running = failedStep({ id: "step-1", state: StepState.InReview, comment: null });
        const cancel = (step: ReviewStep, context: "list" | "editor") =>
            ReviewActionDialogCopy.of({
                kind: "cancel",
                review: createReview({
                    title: "Summer launch",
                    currentStepId: step.id,
                    steps: [step]
                }),
                stepId: null,
                comment: "",
                context,
                touched: false
            }).body;
        const LIST =
            "Review progress on “Summer launch” is lost and editing is unlocked for the requester.";

        expect(cancel(idle, "list")).toBe(LIST);
        expect(cancel(running, "list")).toBe(
            `${LIST} AI tone check is running and will be stopped.`
        );
        expect(cancel(idle, "editor")).toBe(LIST);
    });
});

describe("ReviewActionDialogCopy.restartBody", () => {
    it("uses the no-time body when the end time is unparsable", () => {
        const step = createStep({ finishedOn: "not-a-date", comment: null });

        const body = ReviewActionDialogCopy.restartBody(step);

        expect(body).toBe("Last attempt failed. Restarting runs the step again from the start.");
    });

    it("keeps the reason and drops the unparsable end time", () => {
        const step = createStep({ finishedOn: "not-a-date", comment: "The model timed out." });

        const body = ReviewActionDialogCopy.restartBody(step);

        expect(body).toBe(
            "Last attempt failed: The model timed out. Restarting runs the step again from the start."
        );
    });

    it("shows the time of a valid end time", () => {
        const step = createStep({ finishedOn: new Date(2026, 9, 16, 10, 51).toISOString() });

        const body = ReviewActionDialogCopy.restartBody(step);

        expect(body).toContain("Last attempt failed at ");
        expect(body).not.toContain("NaN");
    });
});
