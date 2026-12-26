// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewDetailsStep } from "./ReviewDetailsStep.js";
import type { ReviewStep } from "~/admin/review/domain/types.js";
import type { ReviewStepRun } from "~/admin/review/domain/types.js";
import type { ReviewAiIssue } from "~/admin/review/domain/types.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createStep } from "~/admin/review/testing/createStep.js";
import { createRunningAiStep } from "~/admin/review/testing/createAutomatedStep.js";
import { createFailedAutomationStep } from "~/admin/review/testing/createAutomatedStep.js";
import { StepState } from "~/shared/review/StepState.js";
import { at as shortAt } from "~/admin/review/testing/at.js";

const NOW = new Date(2026, 9, 16, 15, 0);
const at = (day: number, hour: number, minute: number): string => {
    return new Date(2026, 9, day, hour, minute).toISOString();
};
const LUKA = createActor({ id: "user-2", displayName: "Luka Perić" });

describe("ReviewDetailsStep#whyOwner", () => {
    const assignment = (source: string, overrides = {}) => ({
        source,
        ruleId: null,
        reason: null,
        by: null,
        ...overrides
    });

    it("maps every source to the design text", () => {
        const table: Array<[string, string]> = [
            ["picked", "Picked by requester"],
            ["rule", "Assigned by a routing rule"],
            ["roundRobin", "Round-robin"],
            ["leastLoaded", "Least-loaded"],
            ["pool", "Sent to team pool"],
            ["poolStart", "Started from team pool"]
        ];
        table.forEach(([source, text]) => {
            const step = createStep({ owner: LUKA, assignment: assignment(source) });
            expect(ReviewDetailsStep.of(step).whyOwner()).toBe(text);
        });
    });

    it("uses the server reason for a pool outcome", () => {
        const step = createStep({
            owner: null,
            assignment: assignment("pool", { reason: "No rule matched and the strategy is None" })
        });
        expect(ReviewDetailsStep.of(step).whyOwner()).toBe(
            "No rule matched and the strategy is None"
        );
    });

    it("names who took over or reassigned", () => {
        const operator = createActor({ id: "user-3", displayName: "Jana Dolenc" });
        const takeOver = createStep({
            owner: LUKA,
            assignment: assignment("takeOver", { by: LUKA })
        });
        const reassign = createStep({
            owner: LUKA,
            assignment: assignment("reassign", { by: operator })
        });
        expect(ReviewDetailsStep.of(takeOver).whyOwner()).toBe("Taken over by Luka Perić");
        expect(ReviewDetailsStep.of(reassign).whyOwner()).toBe("Reassigned by Jana Dolenc");
    });

    it("hides the row for AI and automation owners", () => {
        const ai = createStep({
            owner: createActor({ type: "ai", displayName: "model" }),
            assignment: assignment("rule")
        });
        expect(ReviewDetailsStep.of(ai).whyOwner()).toBeNull();
    });

    it("hides the row without an assignment", () => {
        expect(
            ReviewDetailsStep.of(createStep({ owner: LUKA, assignment: null })).whyOwner()
        ).toBeNull();
    });
});

describe("ReviewDetailsStep#times", () => {
    it("is null for a step that was not reached", () => {
        expect(ReviewDetailsStep.of(createStep()).times(NOW)).toBeNull();
    });

    it("writes the date once when everything falls on the day of 'reached'", () => {
        const step = createStep({
            reachedOn: at(6, 10, 41),
            startedOn: at(6, 11, 5),
            finishedOn: at(6, 11, 20)
        });
        expect(ReviewDetailsStep.of(step).times(NOW)).toBe(
            "Reached 6 Oct, 10:41 · started 11:05 · finished 11:20"
        );
    });

    it("writes the date again for a later day", () => {
        const step = createStep({
            reachedOn: at(6, 10, 41),
            startedOn: at(7, 9, 0),
            finishedOn: null
        });
        expect(ReviewDetailsStep.of(step).times(NOW)).toBe(
            "Reached 6 Oct, 10:41 · started 7 Oct, 09:00"
        );
    });

    it("is null when the reached date is invalid", () => {
        expect(ReviewDetailsStep.of(createStep({ reachedOn: "not a date" })).times(NOW)).toBeNull();
    });

    it("leaves out a started or finished time that is invalid", () => {
        const step = createStep({
            reachedOn: at(6, 10, 41),
            startedOn: "not a date",
            finishedOn: at(6, 11, 20)
        });
        expect(ReviewDetailsStep.of(step).times(NOW)).toBe("Reached 6 Oct, 10:41 · finished 11:20");
    });

    it("shows only 'reached' for a step that was not started", () => {
        expect(ReviewDetailsStep.of(createStep({ reachedOn: at(16, 14, 20) })).times(NOW)).toBe(
            "Reached 14:20"
        );
    });
});

const run = (overrides: Partial<ReviewStepRun> = {}): ReviewStepRun => {
    return {
        taskId: "task-1",
        startedOn: shortAt(9, 0),
        finishedOn: shortAt(9, 5),
        outcome: "failed",
        reason: "Webhook returned 503",
        ...overrides
    };
};

const aiStep = (overrides: Partial<ReviewStep> = {}): ReviewStep => {
    return createRunningAiStep({
        state: StepState.Failed,
        startedOn: shortAt(10, 0),
        finishedOn: shortAt(10, 5),
        comment: "Provider unavailable: request timed out after 60 s",
        taskId: "task-2",
        ...overrides
    });
};

describe("ReviewDetailsStep#attempts", () => {
    it("lists the runs oldest first and then the current attempt as the last row", () => {
        const step = aiStep({ runs: [run()] });

        expect(ReviewDetailsStep.of(step).attempts(false)).toEqual([
            {
                number: 1,
                numberText: "#1",
                span: "09:00–09:05",
                outcome: "Failed",
                outcomeTone: "failed",
                reason: "Webhook returned 503",
                taskId: "task-1",
                showTaskLink: false
            },
            {
                number: 2,
                numberText: "#2",
                span: "10:00–10:05",
                outcome: "Failed",
                outcomeTone: "failed",
                reason: "Provider unavailable: request timed out after 60 s",
                taskId: "task-2",
                showTaskLink: false
            }
        ]);
    });

    it("numbers several runs in the order received", () => {
        const step = aiStep({
            runs: [
                run({ taskId: "task-a", startedOn: shortAt(8, 0), finishedOn: shortAt(8, 1) }),
                run({ taskId: "task-b", startedOn: shortAt(9, 0), finishedOn: shortAt(9, 1) })
            ]
        });

        const attempts = ReviewDetailsStep.of(step).attempts(false);

        expect(attempts.map(attempt => attempt.number)).toEqual([1, 2, 3]);
        expect(attempts.map(attempt => attempt.taskId)).toEqual(["task-a", "task-b", "task-2"]);
    });

    it("shows the task link only to an operator and only for a row with a task id", () => {
        const step = aiStep({
            runs: [run({ taskId: null }), run({ taskId: "task-1" })]
        });

        expect(
            ReviewDetailsStep.of(step)
                .attempts(true)
                .map(attempt => attempt.showTaskLink)
        ).toEqual([false, true, true]);
        expect(
            ReviewDetailsStep.of(step)
                .attempts(false)
                .map(attempt => attempt.showTaskLink)
        ).toEqual([false, false, false]);
    });

    it("reads a running current attempt as 'since {start}' and 'Running'", () => {
        const step = aiStep({
            state: StepState.InReview,
            startedOn: shortAt(14, 20),
            finishedOn: null,
            comment: null
        });

        expect(ReviewDetailsStep.of(step).attempts(false)).toEqual([
            {
                number: 1,
                numberText: "#1",
                span: "since 14:20",
                outcome: "Running",
                outcomeTone: "running",
                reason: null,
                taskId: "task-2",
                showTaskLink: false
            }
        ]);
    });

    it("ignores a stale end time while the step is running", () => {
        const step = aiStep({
            state: StepState.InReview,
            startedOn: shortAt(14, 20),
            finishedOn: shortAt(14, 25)
        });

        expect(ReviewDetailsStep.of(step).attempts(false)[0]).toMatchObject({
            span: "since 14:20",
            outcome: "Running",
            outcomeTone: "running"
        });
    });

    it("reads an approved or rejected current attempt with its outcome and no reason", () => {
        const approved = aiStep({ state: StepState.Approved, comment: "Looks fine." });
        const rejected = aiStep({ state: StepState.Rejected, comment: "Too casual." });

        expect(ReviewDetailsStep.of(approved).attempts(false)[0]).toMatchObject({
            span: "10:00–10:05",
            outcome: "Approved",
            outcomeTone: "approved",
            reason: null
        });
        expect(ReviewDetailsStep.of(rejected).attempts(false)[0]).toMatchObject({
            span: "10:00–10:05",
            outcome: "Rejected",
            outcomeTone: "rejected",
            reason: null
        });
    });

    it("works for an automation step", () => {
        const step = createFailedAutomationStep({
            startedOn: shortAt(11, 0),
            finishedOn: shortAt(11, 2)
        });

        expect(ReviewDetailsStep.of(step).attempts(false)[0]).toMatchObject({
            numberText: "#1",
            span: "11:00–11:02",
            outcome: "Failed",
            reason: "Webhook returned 503 Service Unavailable"
        });
    });

    it("has no current row for a step that has not started or is awaiting or pending", () => {
        const notStarted = aiStep({
            state: StepState.Awaiting,
            owner: null,
            startedOn: null,
            finishedOn: null,
            comment: null,
            runs: [run()]
        });
        const pending = aiStep({ state: StepState.Pending, owner: null, runs: [run()] });

        expect(ReviewDetailsStep.of(notStarted).attempts(false)).toHaveLength(1);
        expect(ReviewDetailsStep.of(pending).attempts(false)).toHaveLength(1);
    });

    it("lists nothing for a step a person reviews", () => {
        const person = createStep({
            type: "review",
            state: StepState.Approved,
            owner: createActor({ id: "user-2", displayName: "Luka Perić" }),
            startedOn: shortAt(10, 0),
            finishedOn: shortAt(10, 5),
            runs: [run()]
        });

        expect(ReviewDetailsStep.of(person).attempts(true)).toEqual([]);
    });

    it("reads a run without an end time as running and a run without an outcome as 'Running'", () => {
        const step = aiStep({
            state: StepState.Awaiting,
            owner: null,
            startedOn: null,
            runs: [run({ finishedOn: null, outcome: null, reason: null })]
        });

        expect(ReviewDetailsStep.of(step).attempts(false)[0]).toMatchObject({
            span: "since 09:00",
            outcome: "Running",
            outcomeTone: "running"
        });
    });

    it("shows an outcome it does not know as received", () => {
        const step = aiStep({
            state: StepState.Awaiting,
            owner: null,
            startedOn: null,
            runs: [run({ outcome: "timedOut", reason: null })]
        });

        expect(ReviewDetailsStep.of(step).attempts(false)[0]).toMatchObject({
            span: "09:00–09:05",
            outcome: "timedOut",
            outcomeTone: "failed"
        });
    });

    it("trims the reason and leaves a blank reason out", () => {
        const step = aiStep({
            runs: [run({ reason: "  Webhook returned 503  " }), run({ reason: "   " })],
            comment: null
        });

        const reasons = ReviewDetailsStep.of(step)
            .attempts(false)
            .map(attempt => attempt.reason);

        expect(reasons).toEqual(["Webhook returned 503", null, null]);
    });

    it("leaves out the time span of an unparsable start", () => {
        const step = aiStep({
            state: StepState.Awaiting,
            owner: null,
            startedOn: null,
            runs: [run({ startedOn: "not a date" })]
        });

        expect(ReviewDetailsStep.of(step).attempts(false)[0]).toMatchObject({
            numberText: "#1",
            span: "",
            outcome: "Failed",
            reason: "Webhook returned 503"
        });
    });
});

const issue = (overrides: Partial<ReviewAiIssue> = {}): ReviewAiIssue => {
    return {
        fieldPath: "body",
        severity: "error",
        message: "Tone is too casual.",
        suggestion: "Use a formal greeting.",
        ...overrides
    };
};

describe("ReviewDetailsStep#aiIssues", () => {
    it("shows the severity label, the field, the message and the suggestion line", () => {
        const step = createStep({ issues: [issue()] });

        expect(ReviewDetailsStep.of(step).aiIssues({})).toEqual([
            {
                severityLabel: "Error",
                severityVariant: "destructive",
                field: "body",
                message: "Tone is too casual.",
                suggestion: "Suggestion: Use a formal greeting."
            }
        ]);
    });

    it("labels the three severities and shows any other value as is", () => {
        const step = createStep({
            issues: [
                issue({ severity: "error" }),
                issue({ severity: "warning" }),
                issue({ severity: "info" }),
                issue({ severity: "critical" })
            ]
        });

        expect(
            ReviewDetailsStep.of(step)
                .aiIssues({})
                .map(item => item.severityLabel)
        ).toEqual(["Error", "Warning", "Info", "critical"]);
    });

    it("gives an error the destructive tag, a warning the warning tag and every other severity the neutral one", () => {
        const step = createStep({
            issues: [
                issue({ severity: "warning" }),
                issue({ severity: "error" }),
                issue({ severity: "info" }),
                issue({ severity: "critical" })
            ]
        });

        expect(
            ReviewDetailsStep.of(step)
                .aiIssues({})
                .map(item => item.severityVariant)
        ).toEqual(["warning", "destructive", "neutral-light", "neutral-light"]);
    });

    it("says 'Whole content' for an issue without a field", () => {
        const step = createStep({
            issues: [issue({ fieldPath: null }), issue({ fieldPath: "  " })]
        });

        expect(
            ReviewDetailsStep.of(step)
                .aiIssues({})
                .map(item => item.field)
        ).toEqual(["Whole content", "Whole content"]);
    });

    it("says '—' for an issue without a suggestion", () => {
        const step = createStep({
            issues: [issue({ suggestion: null }), issue({ suggestion: "" })]
        });

        expect(
            ReviewDetailsStep.of(step)
                .aiIssues({})
                .map(item => item.suggestion)
        ).toEqual(["—", "—"]);
    });

    it("keeps the order and returns nothing for a step without issues", () => {
        const step = createStep({
            issues: [issue({ message: "First." }), issue({ message: "Second." })]
        });

        expect(
            ReviewDetailsStep.of(step)
                .aiIssues({})
                .map(item => item.message)
        ).toEqual(["First.", "Second."]);
        expect(ReviewDetailsStep.of(createStep()).aiIssues({})).toEqual([]);
    });

    it("shows the field label instead of the field id (RD5)", () => {
        const step = createStep({ issues: [issue({ fieldPath: "description" })] });
        expect(ReviewDetailsStep.of(step).aiIssues({ description: "Body" })[0].field).toBe("Body");
    });

    it("labels the first segment of a nested path and keeps the rest", () => {
        const step = createStep({ issues: [issue({ fieldPath: "content.0.text" })] });
        expect(ReviewDetailsStep.of(step).aiIssues({ content: "Content" })[0].field).toBe(
            "Content › 0 › text"
        );
    });

    it("keeps the field id when the field has no label", () => {
        const step = createStep({ issues: [issue({ fieldPath: "slug" })] });
        expect(ReviewDetailsStep.of(step).aiIssues({})[0].field).toBe("slug");
    });

    it("never reads an object prototype key as a label", () => {
        const step = createStep({ issues: [issue({ fieldPath: "constructor" })] });
        expect(ReviewDetailsStep.of(step).aiIssues({})[0].field).toBe("constructor");
    });

    it("keeps the field id when the label is empty", () => {
        const step = createStep({ issues: [issue({ fieldPath: "slug" })] });
        expect(ReviewDetailsStep.of(step).aiIssues({ slug: "" })[0].field).toBe("slug");
    });
});

describe("ReviewDetailsStep#timesTitle", () => {
    it("is null for a step that was not reached", () => {
        expect(ReviewDetailsStep.of(createStep()).timesTitle()).toBeNull();
    });

    it("is null when the reached date is invalid", () => {
        expect(
            ReviewDetailsStep.of(createStep({ reachedOn: "not a date" })).timesTitle()
        ).toBeNull();
    });

    it("leaves out a started or finished date that is invalid", () => {
        const step = createStep({
            reachedOn: at(6, 10, 41),
            startedOn: "not a date",
            finishedOn: at(6, 11, 20)
        });

        const result = ReviewDetailsStep.of(step).timesTitle();

        expect(result).toMatch(/^Reached .* · Finished /);
        expect(result).not.toContain("Started");
    });
});
