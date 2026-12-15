// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewDetailsViewModel } from "./ReviewDetailsViewModel.js";
import { SKIPPED_PERSON_LABEL } from "./ReviewDetailsViewModel.js";
import { STEP_RUN_GONE_TEXT } from "./ReviewDetailsViewModel.js";
import { STEP_RUN_PANEL_TITLE } from "./ReviewDetailsViewModel.js";
import type { ReviewAssignmentEntry } from "~/admin/review/domain/types.js";
import type { ReviewStep } from "~/admin/review/domain/types.js";
import type { ReviewStepRun } from "~/admin/review/domain/types.js";
import type { ReviewAiIssue } from "~/admin/review/domain/types.js";
import type { ReviewStepRunInfo } from "~/admin/review/domain/types.js";
import type { ReviewStepRunPanelVm } from "./abstractions.js";
import { createActor } from "~/admin/review/testing/createActor.js";
import { createFlags } from "~/admin/review/testing/createFlags.js";
import { createReview } from "~/admin/review/testing/reviewFixtures.js";
import { createReviewWithFlags } from "~/admin/review/testing/reviewFixtures.js";
import { createStepRunInfo } from "~/admin/review/testing/reviewFixtures.js";
import { createStep } from "~/admin/review/testing/createStep.js";
import { createRunningAiStep } from "~/admin/review/testing/createAutomatedStep.js";
import { createFailedAutomationStep } from "~/admin/review/testing/createAutomatedStep.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";
import { at as shortAt } from "~/admin/review/testing/at.js";

const NOW = new Date(2026, 9, 16, 15, 0);
const at = (day: number, hour: number, minute: number): string => {
    return new Date(2026, 9, day, hour, minute).toISOString();
};
const LUKA = createActor({ id: "user-2", displayName: "Luka Perić" });
interface ContentInput {
    contentTypeLabel: string | null;
    contentUrl: string | null;
}

const CLOSED_STEP_RUN: ReviewStepRunPanelVm = {
    open: false,
    loading: false,
    error: null,
    gone: false,
    rows: []
};

describe("ReviewDetailsViewModel.whyOwner", () => {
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
            expect(ReviewDetailsViewModel.whyOwner(step)).toBe(text);
        });
    });

    it("uses the server reason for a pool outcome", () => {
        const step = createStep({
            owner: null,
            assignment: assignment("pool", { reason: "No rule matched and the strategy is None" })
        });
        expect(ReviewDetailsViewModel.whyOwner(step)).toBe(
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
        expect(ReviewDetailsViewModel.whyOwner(takeOver)).toBe("Taken over by Luka Perić");
        expect(ReviewDetailsViewModel.whyOwner(reassign)).toBe("Reassigned by Jana Dolenc");
    });

    it("hides the row for AI and automation owners (R216, QBZ-63)", () => {
        const ai = createStep({
            owner: createActor({ type: "ai", displayName: "model" }),
            assignment: assignment("rule")
        });
        expect(ReviewDetailsViewModel.whyOwner(ai)).toBeNull();
    });

    it("hides the row without an assignment", () => {
        expect(
            ReviewDetailsViewModel.whyOwner(createStep({ owner: LUKA, assignment: null }))
        ).toBeNull();
    });
});

describe("ReviewDetailsViewModel.stepTimes (QBZ-54)", () => {
    it("is null for a step that was not reached", () => {
        expect(ReviewDetailsViewModel.stepTimes(createStep(), NOW)).toBeNull();
    });

    it("writes the date once when everything falls on the day of 'reached'", () => {
        const step = createStep({
            reachedOn: at(6, 10, 41),
            startedOn: at(6, 11, 5),
            finishedOn: at(6, 11, 20)
        });
        expect(ReviewDetailsViewModel.stepTimes(step, NOW)).toBe(
            "Reached 6 Oct, 10:41 · started 11:05 · finished 11:20"
        );
    });

    it("writes the date again for a later day", () => {
        const step = createStep({
            reachedOn: at(6, 10, 41),
            startedOn: at(7, 9, 0),
            finishedOn: null
        });
        expect(ReviewDetailsViewModel.stepTimes(step, NOW)).toBe(
            "Reached 6 Oct, 10:41 · started 7 Oct, 09:00"
        );
    });

    it("is null when the reached date is invalid", () => {
        expect(
            ReviewDetailsViewModel.stepTimes(createStep({ reachedOn: "not a date" }), NOW)
        ).toBeNull();
    });

    it("leaves out a started or finished time that is invalid", () => {
        const step = createStep({
            reachedOn: at(6, 10, 41),
            startedOn: "not a date",
            finishedOn: at(6, 11, 20)
        });
        expect(ReviewDetailsViewModel.stepTimes(step, NOW)).toBe(
            "Reached 6 Oct, 10:41 · finished 11:20"
        );
    });

    it("shows only 'reached' for a step that was not started", () => {
        expect(
            ReviewDetailsViewModel.stepTimes(createStep({ reachedOn: at(16, 14, 20) }), NOW)
        ).toBe("Reached 14:20");
    });
});

const skip = (
    userId: string,
    reason: string | null,
    userDisplayName: string | null = null
): ReviewAssignmentEntry => ({
    id: `skip-${userId.replace("user-", "u")}`,
    kind: "skip",
    userId,
    userDisplayName,
    assignedOn: at(6, 10, 0),
    source: "pool",
    ruleId: null,
    by: null,
    reason
});

describe("ReviewDetailsViewModel.build", () => {
    const build = (
        review = createReview(),
        flags = createFlags(),
        canViewStepRun = false,
        content: ContentInput = { contentTypeLabel: null, contentUrl: null }
    ) => {
        return ReviewDetailsViewModel.build({
            status: "loaded",
            review: createReviewWithFlags(review, flags),
            error: null,
            openAction: null,
            canViewStepRun,
            stepRun: CLOSED_STEP_RUN,
            now: NOW,
            fieldLabels: {},
            ...content
        });
    };

    it("builds the header lines", () => {
        const review = createReview({
            title: "Spring campaign review",
            targetRevisionId: "entry-1#0003",
            createdOn: at(16, 9, 5),
            createdBy: createActor({ displayName: "Maja Kos" }),
            targetContext: {
                folder: null,
                modelId: "article",
                contentTypeName: "Article",
                title: "Spring campaign",
                author: { id: "user-1", displayName: "Maja Kos" }
            }
        });

        const { header } = build(review);

        expect(header).toEqual({
            title: "Spring campaign review",
            stateTag: null,
            contentLabel: "Spring campaign (#3)",
            contentUrl: null,
            requesterLine: "Requested by Maja Kos",
            requestedLine: "Requested today at 09:05",
            requestedTitle: expect.stringMatching(/^Fri 16 Oct 2026, 09:05 /)
        });
    });

    it("prefixes the content label with the content type and carries the content url", () => {
        const review = createReview({
            targetRevisionId: "entry-1#0003",
            targetContext: {
                folder: null,
                modelId: "article",
                contentTypeName: "Article",
                title: "Summer launch",
                author: { id: "user-1", displayName: "Maja Kos" }
            }
        });

        const { header } = build(review, createFlags(), false, {
            contentTypeLabel: "Article",
            contentUrl: "/cms/content-entries/article/entry-1"
        });

        expect(header?.contentLabel).toBe("Article · Summer launch (#3)");
        expect(header?.contentUrl).toBe("/cms/content-entries/article/entry-1");
    });

    it("leaves out the revision when the target has no version", () => {
        const review = createReview({ targetRevisionId: "entry-1" });

        const { header } = build(review);

        expect(header?.contentLabel).toBe(`${review.targetContext.title}`);
    });

    it("reads a request created today as 'today at' and one created yesterday as 'yesterday at'", () => {
        const today = build(createReview({ createdOn: at(16, 9, 58) }));
        const yesterday = build(createReview({ createdOn: at(15, 23, 50) }));

        expect(today.header?.requestedLine).toBe("Requested today at 09:58");
        expect(yesterday.header?.requestedLine).toBe("Requested yesterday at 23:50");
    });

    it("reads an older request as 'on {date} at {time}'", () => {
        const older = build(createReview({ createdOn: at(6, 14, 20) }));

        expect(older.header?.requestedLine).toBe("Requested on 6 Oct at 14:20");
    });

    it("follows the viewer's day boundary: created 23:50, viewed 00:10 next day is yesterday", () => {
        const review = createReview({ createdOn: at(15, 23, 50) });

        const { header } = ReviewDetailsViewModel.build({
            status: "loaded",
            review: createReviewWithFlags(review, createFlags()),
            error: null,
            openAction: null,
            canViewStepRun: false,
            stepRun: CLOSED_STEP_RUN,
            now: new Date(2026, 9, 16, 0, 10),
            fieldLabels: {},
            contentTypeLabel: null,
            contentUrl: null
        });

        expect(header?.requestedLine).toBe("Requested yesterday at 23:50");
    });

    it("builds a timeline for all six step states", () => {
        const review = createReview({
            steps: [
                createStep({ id: "a", title: "S pending", state: StepState.Pending }),
                createStep({
                    id: "b",
                    title: "S awaiting",
                    state: StepState.Awaiting,
                    reachedOn: at(16, 10, 0)
                }),
                createStep({
                    id: "c",
                    title: "S in review",
                    state: StepState.InReview,
                    owner: LUKA,
                    reachedOn: at(16, 10, 0)
                }),
                createStep({
                    id: "d",
                    title: "S approved",
                    state: StepState.Approved,
                    owner: LUKA,
                    comment: "Looks fine.",
                    reachedOn: at(16, 10, 0)
                }),
                createStep({
                    id: "e",
                    title: "S rejected",
                    state: StepState.Rejected,
                    owner: LUKA,
                    comment: null,
                    reachedOn: at(16, 10, 0)
                }),
                createStep({
                    id: "f",
                    title: "S failed",
                    state: StepState.Failed,
                    owner: createActor({ type: "automation", displayName: "Send webhook" }),
                    reachedOn: at(16, 10, 0)
                })
            ]
        });

        const { steps } = build(review);

        expect(steps.map(step => step.stateLabel)).toEqual([
            "Pending",
            "Awaiting",
            "In review",
            "Approved",
            "Rejected",
            "Failed"
        ]);
        expect(steps[0].ownerLine).toBeNull();
        expect(steps[0].times).toBeNull();
        expect(steps[1].ownerLine).toBe("Team pool");
        expect(steps[2].ownerLine).toBe("Luka Perić");
        expect(steps[3].comment).toBe("Luka Perić: “Looks fine.”");
        expect(steps[4].comment).toBe("Rejected at S rejected.");
        expect(steps[5].ownerLine).toBe("S failed");
    });

    describe("default expansion", () => {
        const expandedIds = (steps: ReturnType<typeof createStep>[]) => {
            const vm = build(createReview({ steps }));
            return vm.steps.filter(step => step.expanded).map(step => step.stepId);
        };

        it("expands only the step in review", () => {
            expect(
                expandedIds([
                    createStep({ id: "a", state: StepState.Approved, owner: LUKA }),
                    createStep({ id: "b", state: StepState.InReview, owner: LUKA }),
                    createStep({ id: "c", state: StepState.Pending })
                ])
            ).toEqual(["b"]);
        });

        it("expands the awaiting step when nobody has started it", () => {
            expect(
                expandedIds([
                    createStep({ id: "a", state: StepState.Approved, owner: LUKA }),
                    createStep({ id: "b", state: StepState.Awaiting }),
                    createStep({ id: "c", state: StepState.Pending })
                ])
            ).toEqual(["b"]);
        });

        it("expands the rejecting step of a stopped review, not the approved ones", () => {
            expect(
                expandedIds([
                    createStep({ id: "a", state: StepState.Approved, owner: LUKA }),
                    createStep({ id: "b", state: StepState.Rejected, owner: LUKA }),
                    createStep({ id: "c", state: StepState.Pending })
                ])
            ).toEqual(["b"]);
        });

        it("expands the failed step of a stopped review", () => {
            expect(
                expandedIds([
                    createStep({ id: "a", state: StepState.Approved, owner: LUKA }),
                    createStep({ id: "b", state: StepState.Failed })
                ])
            ).toEqual(["b"]);
        });

        it("expands the last decided step of a finished review", () => {
            expect(
                expandedIds([
                    createStep({ id: "a", state: StepState.Approved, owner: LUKA }),
                    createStep({ id: "b", state: StepState.Approved, owner: LUKA })
                ])
            ).toEqual(["b"]);
        });

        it("expands nothing before any step was reached", () => {
            expect(
                expandedIds([
                    createStep({ id: "a", state: StepState.Pending }),
                    createStep({ id: "b", state: StepState.Pending })
                ])
            ).toEqual([]);
        });
    });

    it("hides 'Why this owner' for an AI step and shows it for a person", () => {
        const review = createReview({
            steps: [
                createStep({
                    id: "a",
                    title: "AI check",
                    type: "ai",
                    state: StepState.Approved,
                    owner: createActor({ type: "ai", displayName: "model" }),
                    assignment: { source: "rule", ruleId: null, reason: null, by: null },
                    reachedOn: at(16, 10, 0)
                }),
                createStep({
                    id: "b",
                    state: StepState.InReview,
                    owner: LUKA,
                    assignment: { source: "poolStart", ruleId: null, reason: null, by: null },
                    reachedOn: at(16, 10, 0)
                })
            ]
        });

        const { steps } = build(review);

        expect(steps[0].typeLabel).toBe("AI");
        expect(steps[0].whyOwner).toBeNull();
        expect(steps[1].typeLabel).toBe("People");
        expect(steps[1].whyOwner).toBe("Started from team pool");
    });

    it("shows the skipped-by-assignment box exactly as received (D89)", () => {
        const review = createReview({
            steps: [
                createStep({
                    state: StepState.InReview,
                    owner: LUKA,
                    reachedOn: at(16, 10, 0),
                    assignments: [
                        skip("user-9", "is the requester", "Pat Kim"),
                        skip("user-8", "excluded until 20 Oct: on leave"),
                        skip("user-7", "is on leave", "   "),
                        {
                            id: "outcome-1",
                            kind: "outcome",
                            userId: "user-2",
                            userDisplayName: "Luka Perić",
                            assignedOn: at(16, 10, 0),
                            source: "pool",
                            ruleId: null,
                            by: null,
                            reason: null
                        }
                    ]
                })
            ]
        });

        const { steps } = build(review);

        expect(steps[0].skipped).toEqual([
            { id: "skip-u9", name: "Pat Kim", reason: "is the requester" },
            {
                id: "skip-u8",
                name: SKIPPED_PERSON_LABEL,
                reason: "excluded until 20 Oct: on leave"
            },
            { id: "skip-u7", name: SKIPPED_PERSON_LABEL, reason: "is on leave" }
        ]);
        expect(SKIPPED_PERSON_LABEL).toBe("A person");
        expect(JSON.stringify(steps[0])).not.toContain("user-9");
        expect(JSON.stringify(steps[0])).not.toContain("user-8");
        expect(JSON.stringify(steps[0])).not.toContain("user-7");
    });

    it("gives two unresolved users with the same reason distinct ids", () => {
        const review = createReview({
            steps: [
                createStep({
                    assignments: [skip("user-1", "is on leave"), skip("user-2", "is on leave")]
                })
            ]
        });

        const skipped = build(review).steps[0].skipped ?? [];

        expect(skipped.map(item => item.id)).toEqual(["skip-u1", "skip-u2"]);
    });

    it("has no skipped box without skip entries or without assignments", () => {
        const none = build(createReview({ steps: [createStep({ assignments: null })] }));
        const empty = build(createReview({ steps: [createStep({ assignments: [] })] }));
        expect(none.steps[0].skipped).toBeNull();
        expect(empty.steps[0].skipped).toBeNull();
    });

    it("offers the footer actions from the server flags for the current step", () => {
        const review = createReview({ currentStepId: "step-1" });

        const { actions } = build(review, createFlags({ canTakeOver: true, canReassign: true }));

        expect(actions.map(action => [action.kind, action.stepId])).toEqual([
            ["reassign", "step-1"],
            ["takeOver", "step-1"]
        ]);
    });

    it("shows a cancelled review read-only: steps without an open one, no actions (QBZ-1)", () => {
        const review = createReview({
            state: ReviewState.Cancelled,
            isActive: false,
            lastChangedOn: at(16, 14, 20),
            steps: [
                createStep({ id: "s1", state: StepState.Approved }),
                createStep({ id: "s2", state: StepState.InReview, owner: LUKA })
            ]
        });

        const vm = build(review, createFlags({ canCancel: true }));

        expect(vm.header?.stateTag).toEqual({
            label: "Cancelled",
            variant: "neutral-base-outline"
        });
        expect(vm.steps.map(step => step.stepId)).toEqual(["s1", "s2"]);
        expect(vm.steps.some(step => step.expanded)).toBe(false);
        expect(vm.actions).toEqual([]);
    });

    it("replaces the tag of an unfinished step with a neutral Cancelled one", () => {
        const review = createReview({
            state: ReviewState.Cancelled,
            isActive: false,
            steps: [
                createStep({ id: "s1", state: StepState.Approved }),
                createStep({ id: "s2", state: StepState.Awaiting, owner: LUKA }),
                createStep({ id: "s3", state: StepState.InReview, owner: LUKA }),
                createStep({ id: "s4", state: StepState.Failed, owner: LUKA }),
                createStep({ id: "s5", state: StepState.Pending })
            ]
        });

        const tags = build(review).steps.map(step => [step.stateLabel, step.stateVariant]);

        expect(tags).toEqual([
            ["Approved", "success-light"],
            ["Cancelled", "neutral-base-outline"],
            ["Cancelled", "neutral-base-outline"],
            ["Cancelled", "neutral-base-outline"],
            ["Pending", "neutral-base-outline"]
        ]);
        expect(build(review).steps.map(step => step.cancelled)).toEqual([
            false,
            true,
            true,
            true,
            false
        ]);
    });

    it("names who cancelled the review and when (R252)", () => {
        const review = createReview({
            state: ReviewState.Cancelled,
            isActive: false,
            lastChangedOn: at(16, 14, 20),
            cancelledBy: createActor({ id: "user-5", displayName: "Nina Cole" })
        });

        const vm = build(review);

        expect(vm.cancelledText).toMatch(
            /^This review was cancelled by Nina Cole on Fri 16 Oct 2026, 14:20 .+\.$/
        );
    });

    it("falls back to 'Someone' for a blank or missing canceller name", () => {
        const blank = createReview({
            state: ReviewState.Cancelled,
            isActive: false,
            lastChangedOn: at(16, 14, 20),
            cancelledBy: createActor({ displayName: "  " })
        });
        const missing = createReview({
            state: ReviewState.Cancelled,
            isActive: false,
            lastChangedOn: at(16, 14, 20),
            cancelledBy: null
        });

        expect(build(blank).cancelledText).toContain("This review was cancelled by Someone on ");
        expect(build(missing).cancelledText).toContain("This review was cancelled by Someone on ");
    });

    it("names who force published the review and when", () => {
        const review = createReview({
            state: ReviewState.Overridden,
            isActive: false,
            overriddenBy: createActor({ id: "user-6", displayName: "Maja Kos" }),
            overriddenOn: at(17, 9, 5)
        });

        const vm = build(review);

        expect(vm.overriddenText).toMatch(
            /^This review was force published by Maja Kos on Sat 17 Oct 2026, 09:05 .+\.$/
        );
        expect(vm.cancelledText).toBeNull();
    });

    it("builds the loading and failed states without a header", () => {
        const loading = ReviewDetailsViewModel.build({
            status: "loading",
            review: null,
            error: null,
            openAction: null,
            canViewStepRun: false,
            stepRun: CLOSED_STEP_RUN,
            now: NOW,
            fieldLabels: {},
            contentTypeLabel: null,
            contentUrl: null
        });
        const failed = ReviewDetailsViewModel.build({
            status: "failed",
            review: null,
            error: "The server did not respond. Try again in a moment.",
            openAction: null,
            canViewStepRun: false,
            stepRun: CLOSED_STEP_RUN,
            now: NOW,
            fieldLabels: {},
            contentTypeLabel: null,
            contentUrl: null
        });

        expect(loading.header).toBeNull();
        expect(loading.steps).toEqual([]);
        expect(failed.error).toBe("The server did not respond. Try again in a moment.");
        expect(failed.actions).toEqual([]);
    });

    it("carries the attempts, the issues and the failure reason of an AI step (R261, R264)", () => {
        const review = createReview({
            steps: [
                createStep({
                    title: "AI tone check",
                    type: "ai",
                    state: StepState.Failed,
                    owner: createActor({ type: "ai", displayName: "model" }),
                    reachedOn: at(16, 9, 0),
                    startedOn: at(16, 10, 0),
                    finishedOn: at(16, 10, 5),
                    comment: "Provider unavailable: request timed out after 60 s",
                    taskId: "task-2",
                    runs: [
                        {
                            taskId: "task-1",
                            startedOn: at(16, 9, 0),
                            finishedOn: at(16, 9, 5),
                            outcome: "failed",
                            reason: "Webhook returned 503"
                        }
                    ],
                    issues: [
                        {
                            fieldPath: "title",
                            severity: "warning",
                            message: "Title is long.",
                            suggestion: null
                        }
                    ]
                })
            ]
        });

        const { steps } = build(review, createFlags(), true);

        expect(steps[0].running).toBe(false);
        expect(steps[0].failedReason).toBe(
            "Failed at 10:05: Provider unavailable: request timed out after 60 s"
        );
        expect(steps[0].comment).toBeNull();
        expect(steps[0].attempts).toEqual([
            {
                number: 1,
                numberText: "#1",
                span: "09:00–09:05",
                outcome: "Failed",
                outcomeTone: "failed",
                reason: "Webhook returned 503",
                taskId: "task-1",
                showTaskLink: true
            },
            {
                number: 2,
                numberText: "#2",
                span: "10:00–10:05",
                outcome: "Failed",
                outcomeTone: "failed",
                reason: "Provider unavailable: request timed out after 60 s",
                taskId: "task-2",
                showTaskLink: true
            }
        ]);
        expect(steps[0].issues).toEqual([
            {
                severityLabel: "Warning",
                severityVariant: "warning",
                field: "title",
                message: "Title is long.",
                suggestion: "—"
            }
        ]);
    });

    it("hides the task link from a viewer who is not an operator (R258)", () => {
        const review = createReview({
            steps: [
                createStep({
                    type: "automation",
                    state: StepState.Failed,
                    owner: createActor({ type: "automation", displayName: "Send webhook" }),
                    startedOn: at(16, 10, 0),
                    finishedOn: at(16, 10, 5),
                    taskId: "task-2"
                })
            ]
        });

        const viewer = build(review, createFlags(), false).steps[0].attempts;
        const operator = build(review, createFlags(), true).steps[0].attempts;

        expect(viewer.map(attempt => attempt.showTaskLink)).toEqual([false]);
        expect(operator.map(attempt => attempt.showTaskLink)).toEqual([true]);
    });

    it("marks a running step and shows its attempt as running", () => {
        const review = createReview({
            steps: [
                createStep({
                    type: "ai",
                    state: StepState.InReview,
                    owner: createActor({ type: "ai", displayName: "model" }),
                    reachedOn: at(16, 14, 19),
                    startedOn: at(16, 14, 20)
                }),
                createStep({
                    id: "step-2",
                    state: StepState.InReview,
                    owner: LUKA,
                    reachedOn: at(16, 14, 19),
                    startedOn: at(16, 14, 20)
                })
            ]
        });

        const { steps } = build(review);

        expect(steps.map(step => step.running)).toEqual([true, false]);
        expect(steps[0].stateLabel).toBe("Running");
        expect(steps[0].attempts[0]).toMatchObject({
            numberText: "#1",
            span: "since 14:20",
            outcome: "Running"
        });
        expect(steps[1].attempts).toEqual([]);
        expect(steps[1].failedReason).toBeNull();
    });

    it("has no failure reason for a failed step without a comment, and keeps other comments", () => {
        const review = createReview({
            steps: [
                createStep({
                    id: "a",
                    type: "ai",
                    state: StepState.Failed,
                    owner: createActor({ type: "ai", displayName: "model" }),
                    comment: "   "
                }),
                createStep({
                    id: "b",
                    state: StepState.Approved,
                    owner: LUKA,
                    comment: "Looks fine."
                })
            ]
        });

        const { steps } = build(review);

        expect(steps[0].failedReason).toBeNull();
        expect(steps[0].comment).toBeNull();
        expect(steps[1].failedReason).toBeNull();
        expect(steps[1].comment).toBe("Luka Perić: “Looks fine.”");
    });

    it("never puts the task id of a step without a link into the text of a row", () => {
        const review = createReview({
            steps: [
                createStep({
                    type: "ai",
                    state: StepState.Failed,
                    owner: createActor({ type: "ai", displayName: "model" }),
                    startedOn: at(16, 10, 0),
                    finishedOn: at(16, 10, 5),
                    taskId: "task-secret-1"
                })
            ]
        });

        const { steps } = build(review);

        const { numberText, span, outcome, reason } = steps[0].attempts[0];
        expect(JSON.stringify([numberText, span, outcome, reason])).not.toContain("task-secret-1");
    });

    it("gives every time a full date, time and timezone on hover (QBZ-54)", () => {
        const review = createReview({
            steps: [
                createStep({
                    state: StepState.Approved,
                    owner: LUKA,
                    reachedOn: at(6, 10, 41),
                    startedOn: at(6, 11, 5),
                    finishedOn: at(6, 11, 20)
                })
            ]
        });

        const { steps } = build(review);

        expect(steps[0].timesTitle).toContain("Reached");
        expect(steps[0].timesTitle).toContain("6 Oct 2026");
        expect(steps[0].timesTitle).toContain("Finished");
    });

    it("reads 'Running' for a running AI step and 'In review' for a step a person reviews (R263)", () => {
        const review = createReview({
            steps: [
                createRunningAiStep({ id: "a" }),
                createStep({
                    id: "b",
                    state: StepState.InReview,
                    owner: LUKA,
                    reachedOn: at(16, 14, 19)
                })
            ]
        });

        const { steps } = build(review);

        expect(steps.map(step => step.stateLabel)).toEqual(["Running", "In review"]);
    });

    it("carries the step run panel in every state of the drawer", () => {
        const panel: ReviewStepRunPanelVm = {
            open: true,
            loading: false,
            error: null,
            gone: false,
            rows: [{ label: "Status", value: "Done" }]
        };
        const input = {
            error: null,
            openAction: null,
            canViewStepRun: true,
            stepRun: panel,
            now: NOW,
            fieldLabels: {},
            contentTypeLabel: null,
            contentUrl: null
        };

        const loaded = ReviewDetailsViewModel.build({
            ...input,
            status: "loaded",
            review: createReviewWithFlags(createReview(), createFlags())
        });
        const loading = ReviewDetailsViewModel.build({ ...input, status: "loading", review: null });
        const cancelled = ReviewDetailsViewModel.build({
            ...input,
            status: "loaded",
            review: createReviewWithFlags(
                createReview({ state: ReviewState.Cancelled }),
                createFlags()
            )
        });

        expect(loaded.stepRun).toBe(panel);
        expect(loading.stepRun).toBe(panel);
        expect(cancelled.stepRun).toBe(panel);
    });

    it("is render-ready: plain data only (R234)", () => {
        const vm = build();
        expect(JSON.parse(JSON.stringify(vm))).toEqual(vm);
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

// The AI step "AI tone check", failed 10:00-10:05 with its task and reason.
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

describe("ReviewDetailsViewModel.attempts (R261)", () => {
    it("lists the runs oldest first and then the current attempt as the last row", () => {
        const step = aiStep({ runs: [run()] });

        expect(ReviewDetailsViewModel.attempts(step, false)).toEqual([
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

        const attempts = ReviewDetailsViewModel.attempts(step, false);

        expect(attempts.map(attempt => attempt.number)).toEqual([1, 2, 3]);
        expect(attempts.map(attempt => attempt.taskId)).toEqual(["task-a", "task-b", "task-2"]);
    });

    it("shows the task link only to an operator and only for a row with a task id", () => {
        const step = aiStep({
            runs: [run({ taskId: null }), run({ taskId: "task-1" })]
        });

        expect(
            ReviewDetailsViewModel.attempts(step, true).map(attempt => attempt.showTaskLink)
        ).toEqual([false, true, true]);
        expect(
            ReviewDetailsViewModel.attempts(step, false).map(attempt => attempt.showTaskLink)
        ).toEqual([false, false, false]);
    });

    it("reads a running current attempt as 'since {start}' and 'Running'", () => {
        const step = aiStep({
            state: StepState.InReview,
            startedOn: shortAt(14, 20),
            finishedOn: null,
            comment: null
        });

        expect(ReviewDetailsViewModel.attempts(step, false)).toEqual([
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

        expect(ReviewDetailsViewModel.attempts(step, false)[0]).toMatchObject({
            span: "since 14:20",
            outcome: "Running",
            outcomeTone: "running"
        });
    });

    it("reads an approved or rejected current attempt with its outcome and no reason", () => {
        const approved = aiStep({ state: StepState.Approved, comment: "Looks fine." });
        const rejected = aiStep({ state: StepState.Rejected, comment: "Too casual." });

        expect(ReviewDetailsViewModel.attempts(approved, false)[0]).toMatchObject({
            span: "10:00–10:05",
            outcome: "Approved",
            outcomeTone: "approved",
            reason: null
        });
        expect(ReviewDetailsViewModel.attempts(rejected, false)[0]).toMatchObject({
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

        expect(ReviewDetailsViewModel.attempts(step, false)[0]).toMatchObject({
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

        expect(ReviewDetailsViewModel.attempts(notStarted, false)).toHaveLength(1);
        expect(ReviewDetailsViewModel.attempts(pending, false)).toHaveLength(1);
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

        expect(ReviewDetailsViewModel.attempts(person, true)).toEqual([]);
    });

    it("reads a run without an end time as running and a run without an outcome as 'Running'", () => {
        const step = aiStep({
            state: StepState.Awaiting,
            owner: null,
            startedOn: null,
            runs: [run({ finishedOn: null, outcome: null, reason: null })]
        });

        expect(ReviewDetailsViewModel.attempts(step, false)[0]).toMatchObject({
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

        expect(ReviewDetailsViewModel.attempts(step, false)[0]).toMatchObject({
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

        const reasons = ReviewDetailsViewModel.attempts(step, false).map(attempt => attempt.reason);

        expect(reasons).toEqual(["Webhook returned 503", null, null]);
    });

    it("leaves out the time span of an unparsable start", () => {
        const step = aiStep({
            state: StepState.Awaiting,
            owner: null,
            startedOn: null,
            runs: [run({ startedOn: "not a date" })]
        });

        expect(ReviewDetailsViewModel.attempts(step, false)[0]).toMatchObject({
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

describe("ReviewDetailsViewModel.aiIssues (R264)", () => {
    it("shows the severity label, the field, the message and the suggestion line", () => {
        const step = createStep({ issues: [issue()] });

        expect(ReviewDetailsViewModel.aiIssues(step, {})).toEqual([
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

        expect(ReviewDetailsViewModel.aiIssues(step, {}).map(item => item.severityLabel)).toEqual([
            "Error",
            "Warning",
            "Info",
            "critical"
        ]);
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

        expect(ReviewDetailsViewModel.aiIssues(step, {}).map(item => item.severityVariant)).toEqual(
            ["warning", "destructive", "neutral-light", "neutral-light"]
        );
    });

    it("says 'Whole content' for an issue without a field", () => {
        const step = createStep({
            issues: [issue({ fieldPath: null }), issue({ fieldPath: "  " })]
        });

        expect(ReviewDetailsViewModel.aiIssues(step, {}).map(item => item.field)).toEqual([
            "Whole content",
            "Whole content"
        ]);
    });

    it("says '—' for an issue without a suggestion", () => {
        const step = createStep({
            issues: [issue({ suggestion: null }), issue({ suggestion: "" })]
        });

        expect(ReviewDetailsViewModel.aiIssues(step, {}).map(item => item.suggestion)).toEqual([
            "—",
            "—"
        ]);
    });

    it("keeps the order and returns nothing for a step without issues", () => {
        const step = createStep({
            issues: [issue({ message: "First." }), issue({ message: "Second." })]
        });

        expect(ReviewDetailsViewModel.aiIssues(step, {}).map(item => item.message)).toEqual([
            "First.",
            "Second."
        ]);
        expect(ReviewDetailsViewModel.aiIssues(createStep(), {})).toEqual([]);
    });

    it("shows the field label instead of the field id (RD5)", () => {
        const step = createStep({ issues: [issue({ fieldPath: "description" })] });
        expect(ReviewDetailsViewModel.aiIssues(step, { description: "Body" })[0].field).toBe(
            "Body"
        );
    });

    it("labels the first segment of a nested path and keeps the rest", () => {
        const step = createStep({ issues: [issue({ fieldPath: "content.0.text" })] });
        expect(ReviewDetailsViewModel.aiIssues(step, { content: "Content" })[0].field).toBe(
            "Content › 0 › text"
        );
    });

    it("keeps the field id when the field has no label", () => {
        const step = createStep({ issues: [issue({ fieldPath: "slug" })] });
        expect(ReviewDetailsViewModel.aiIssues(step, {})[0].field).toBe("slug");
    });

    it("never reads an object prototype key as a label", () => {
        const step = createStep({ issues: [issue({ fieldPath: "constructor" })] });
        expect(ReviewDetailsViewModel.aiIssues(step, {})[0].field).toBe("constructor");
    });

    it("keeps the field id when the label is empty", () => {
        const step = createStep({ issues: [issue({ fieldPath: "slug" })] });
        expect(ReviewDetailsViewModel.aiIssues(step, { slug: "" })[0].field).toBe("slug");
    });
});

describe("ReviewDetailsViewModel.stepTimesTitle", () => {
    it("is null for a step that was not reached", () => {
        expect(ReviewDetailsViewModel.stepTimesTitle(createStep())).toBeNull();
    });

    it("is null when the reached date is invalid", () => {
        expect(
            ReviewDetailsViewModel.stepTimesTitle(createStep({ reachedOn: "not a date" }))
        ).toBeNull();
    });

    it("leaves out a started or finished date that is invalid", () => {
        const step = createStep({
            reachedOn: at(6, 10, 41),
            startedOn: "not a date",
            finishedOn: at(6, 11, 20)
        });

        const result = ReviewDetailsViewModel.stepTimesTitle(step);

        expect(result).toMatch(/^Reached .* · Finished /);
        expect(result).not.toContain("Started");
    });
});

// A failed run on top of Task 8's builder defaults (done, approved, one iteration).
const FAILED_RUN: Partial<ReviewStepRunInfo> = {
    status: "failed",
    startedOn: shortAt(9, 0),
    finishedOn: shortAt(9, 5),
    iterations: 3,
    outcome: "failed",
    reason: "Provider unavailable: request timed out after 60 s"
};

const open = (info: ReviewStepRunInfo | null, overrides = {}) => {
    return ReviewDetailsViewModel.stepRunPanel({
        open: true,
        loading: false,
        error: null,
        info,
        ...overrides
    });
};

describe("ReviewDetailsViewModel.stepRunPanel (R264)", () => {
    it("names the heading", () => {
        expect(STEP_RUN_PANEL_TITLE).toBe("Background task");
        expect(STEP_RUN_GONE_TEXT).toBe("This task is no longer available.");
    });

    it("is closed and empty while closed", () => {
        expect(
            ReviewDetailsViewModel.stepRunPanel({
                open: false,
                loading: false,
                error: null,
                info: null
            })
        ).toEqual({
            open: false,
            loading: false,
            error: null,
            gone: false,
            rows: []
        });
    });

    it("is loading and has no rows while loading, even if an old result is still there", () => {
        expect(open(createStepRunInfo(FAILED_RUN), { loading: true })).toEqual({
            open: true,
            loading: true,
            error: null,
            gone: false,
            rows: []
        });
    });

    it("shows the error and nothing else when the load failed", () => {
        expect(open(null, { error: "The server did not respond. Try again in a moment." })).toEqual(
            {
                open: true,
                loading: false,
                error: "The server did not respond. Try again in a moment.",
                gone: false,
                rows: []
            }
        );
    });

    it("is gone when the load returned no task", () => {
        expect(open(null)).toEqual({
            open: true,
            loading: false,
            error: null,
            gone: true,
            rows: []
        });
    });

    it("shows status, times, iterations and reason in that order", () => {
        const panel = open(createStepRunInfo(FAILED_RUN));

        expect(panel.gone).toBe(false);
        expect(panel.rows).toEqual([
            { label: "Status", value: "Failed" },
            { label: "Started", value: expect.stringMatching(/^Fri 16 Oct 2026, 09:00 /) },
            { label: "Finished", value: expect.stringMatching(/^Fri 16 Oct 2026, 09:05 /) },
            { label: "Iterations", value: "3" },
            { label: "Reason", value: "Provider unavailable: request timed out after 60 s" }
        ]);
    });

    it("labels every status", () => {
        const labels = (["pending", "running", "done", "failed", "aborted"] as const).map(
            status => {
                return open(createStepRunInfo({ ...FAILED_RUN, status })).rows[0].value;
            }
        );

        expect(labels).toEqual(["Pending", "Running", "Done", "Failed", "Aborted"]);
    });

    it("leaves out the rows that have no value", () => {
        const panel = open(
            createStepRunInfo({
                ...FAILED_RUN,
                status: "pending",
                startedOn: null,
                finishedOn: null,
                iterations: 0,
                reason: null
            })
        );

        expect(panel.rows).toEqual([
            { label: "Status", value: "Pending" },
            { label: "Iterations", value: "0" }
        ]);
    });

    it("leaves out a blank reason and an unparsable time", () => {
        const panel = open(
            createStepRunInfo({ ...FAILED_RUN, reason: "   ", startedOn: "not a date" })
        );

        expect(panel.rows.map(row => row.label)).toEqual(["Status", "Finished", "Iterations"]);
    });

    it("never shows the task id or the outcome", () => {
        const text = JSON.stringify(
            open(createStepRunInfo({ ...FAILED_RUN, taskId: "task-secret-1" }))
        );

        expect(text).not.toContain("task-secret-1");
    });
});
