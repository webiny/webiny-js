import type { ReviewAssignmentEntry } from "~/admin/review/domain/types.js";
import type { ReviewStep } from "~/admin/review/domain/types.js";
import type { ReviewAiIssue } from "~/admin/review/domain/types.js";
import { ReviewTime } from "~/admin/review/presentation/time/ReviewTime.js";
import { TargetReviewStep } from "~/admin/review/presentation/targetReview/TargetReviewStep.js";
import { ReviewStateTag } from "~/admin/review/presentation/targetReview/ReviewStateTag.js";
import { StepType } from "~/admin/domain/workflow/StepType.js";
import type { ReviewDetailsSkippedVm } from "./abstractions.js";
import type { ReviewDetailsStepVm } from "./abstractions.js";
import type { ReviewFieldLabels } from "./abstractions.js";
import type { ReviewAttemptVm } from "./abstractions.js";
import type { ReviewAiIssueVm } from "./abstractions.js";
import type { TargetReviewTag } from "../targetReview/abstractions.js";
import type { TargetReviewTagVariant } from "../targetReview/abstractions.js";
import { StepState } from "~/shared/review/StepState.js";
import type { AttemptOutcomeTone } from "./AttemptOutcomeTone.js";

interface AttemptRow {
    number: number;
    startedOn: string;
    finishedOn: string | null;
    outcome: string | null;
    reason: string | null;
    taskId: string | null;
    canViewStepRun: boolean;
}

export interface ReviewDetailsStepVmParams {
    now: Date;
    canViewStepRun: boolean;
    fieldLabels: ReviewFieldLabels;
    expandedStepId: string | null;
    cancelled: boolean;
}

export class ReviewDetailsStep {
    private static readonly SKIPPED_PERSON_LABEL = "A person";

    private static readonly UNFINISHED_STATES: StepState[] = [
        StepState.Awaiting,
        StepState.InReview,
        StepState.Failed
    ];

    private static readonly CANCELLED_STEP_TAG: TargetReviewTag = {
        label: "Cancelled",
        variant: "neutral-base-outline"
    };

    private static readonly AUTOMATED_STEP_TYPES: string[] = ["ai", "automation"];

    private static readonly WHOLE_CONTENT = "Whole content";

    private static readonly NO_SUGGESTION = "—";

    private constructor(private readonly step: ReviewStep) {}

    static of(step: ReviewStep): ReviewDetailsStep {
        return new ReviewDetailsStep(step);
    }

    vm(params: ReviewDetailsStepVmParams): ReviewDetailsStepVm {
        const step = this.step;
        const targetStep = TargetReviewStep.of(step);
        let running = targetStep.isRunning();
        let tag = ReviewStateTag.forStep(step.state, running);
        const stepCancelled =
            params.cancelled && ReviewDetailsStep.UNFINISHED_STATES.includes(step.state);
        if (stepCancelled) {
            running = false;
            tag = ReviewDetailsStep.CANCELLED_STEP_TAG;
        }
        const reached = step.state !== StepState.Pending;
        let ownerLine: string | null = null;
        if (reached) {
            ownerLine = targetStep.ownerLabel();
        }
        return {
            stepId: step.id,
            expanded: step.id === params.expandedStepId,
            title: step.title,
            color: step.color,
            typeLabel: StepType.withTitle(step.type, step.typeTitle).label,
            state: step.state,
            stateLabel: tag.label,
            stateVariant: tag.variant,
            ownerLine,
            whyOwner: this.whyOwner(),
            times: this.times(params.now),
            timesTitle: this.timesTitle(),
            comment: this.comment(),
            skipped: this.skipped(),
            running,
            cancelled: stepCancelled,
            failedReason: this.failedReason(params.now),
            attempts: this.attempts(params.canViewStepRun),
            issues: this.aiIssues(params.fieldLabels)
        };
    }

    attempts(canViewStepRun: boolean): ReviewAttemptVm[] {
        const step = this.step;
        if (!ReviewDetailsStep.AUTOMATED_STEP_TYPES.includes(step.type)) {
            return [];
        }

        const attempts = step.runs.map((run, index) => {
            return ReviewDetailsStep.toAttempt({
                number: index + 1,
                startedOn: run.startedOn,
                finishedOn: run.finishedOn,
                outcome: run.outcome,
                reason: run.reason,
                taskId: run.taskId,
                canViewStepRun
            });
        });

        const running = step.state === StepState.InReview;
        const hasOutcome = this.currentOutcome() !== null;
        if (step.startedOn === null || (!running && !hasOutcome)) {
            return attempts;
        }

        let finishedOn: string | null = null;
        if (!running) {
            finishedOn = step.finishedOn;
        }
        let reason: string | null = null;
        if (step.state === StepState.Failed) {
            reason = step.comment;
        }
        const current = ReviewDetailsStep.toAttempt({
            number: step.runs.length + 1,
            startedOn: step.startedOn,
            finishedOn,
            outcome: this.currentOutcome(),
            reason,
            taskId: step.taskId,
            canViewStepRun
        });
        attempts.push(current);
        return attempts;
    }

    aiIssues(fieldLabels: ReviewFieldLabels): ReviewAiIssueVm[] {
        return this.step.issues.map(issue => ReviewDetailsStep.toIssueVm(issue, fieldLabels));
    }

    times(now: Date): string | null {
        const step = this.step;
        if (step.reachedOn === null) {
            return null;
        }

        const reached = new Date(step.reachedOn);
        const reachedText = ReviewTime.parse(step.reachedOn).formatted(now);
        if (reachedText === "") {
            return null;
        }
        let text = `Reached ${reachedText}`;

        const later: Array<[string, string | null]> = [
            ["started", step.startedOn],
            ["finished", step.finishedOn]
        ];
        later.forEach(([label, iso]) => {
            if (iso === null) {
                return;
            }
            const date = new Date(iso);
            if (ReviewDetailsStep.isSameDay(date, reached)) {
                const time = ReviewTime.fromDate(date).timeOfDay();
                text += ` · ${label} ${time}`;
                return;
            }
            const formatted = ReviewTime.parse(iso).formatted(now);
            if (formatted === "") {
                return;
            }
            text += ` · ${label} ${formatted}`;
        });

        return text;
    }

    timesTitle(): string | null {
        const step = this.step;
        if (step.reachedOn === null) {
            return null;
        }

        const reached = ReviewTime.parse(step.reachedOn).full();
        if (reached === "") {
            return null;
        }
        const parts = [`Reached ${reached}`];
        if (step.startedOn !== null) {
            const started = ReviewTime.parse(step.startedOn).full();
            if (started !== "") {
                parts.push(`Started ${started}`);
            }
        }
        if (step.finishedOn !== null) {
            const finished = ReviewTime.parse(step.finishedOn).full();
            if (finished !== "") {
                parts.push(`Finished ${finished}`);
            }
        }
        return parts.join(" · ");
    }

    whyOwner(): string | null {
        const step = this.step;
        if (step.owner !== null && step.owner.type !== "user") {
            return null;
        }
        const assignment = step.assignment;
        if (assignment === null) {
            return null;
        }

        let by = "someone";
        if (assignment.by) {
            by = assignment.by.displayName;
        }

        switch (assignment.source) {
            case "picked":
                return "Picked by requester";
            case "rule":
                return "Assigned by a routing rule";
            case "roundRobin":
                return "Round-robin";
            case "leastLoaded":
                return "Least-loaded";
            case "pool":
                return assignment.reason ? assignment.reason : "Sent to team pool";
            case "poolStart":
                return "Started from team pool";
            case "takeOver":
                return `Taken over by ${by}`;
            case "reassign":
                return `Reassigned by ${by}`;
            default:
                return null;
        }
    }

    private comment(): string | null {
        const step = this.step;
        if (step.state === StepState.Failed) {
            return null;
        }
        const targetStep = TargetReviewStep.of(step);
        const comment = step.comment ? step.comment.trim() : "";
        if (comment !== "") {
            const owner = targetStep.ownerLabel();
            return `${owner}: “${comment}”`;
        }
        if (step.state === StepState.Rejected) {
            return targetStep.rejectionText();
        }
        return null;
    }

    private skipped(): ReviewDetailsSkippedVm[] | null {
        const step = this.step;
        if (step.assignments === null) {
            return null;
        }
        const skipped = step.assignments
            .filter(entry => entry.kind === "skip")
            .map(entry => {
                return {
                    id: entry.id,
                    name: ReviewDetailsStep.getSkippedName(entry),
                    reason: entry.reason ? entry.reason : ""
                };
            });
        if (skipped.length === 0) {
            return null;
        }
        return skipped;
    }

    private failedReason(now: Date): string | null {
        const step = this.step;
        if (step.state !== StepState.Failed) {
            return null;
        }
        const reason = step.comment ? step.comment.trim() : "";
        if (reason === "") {
            return null;
        }
        const failedOn = step.finishedOn ?? step.startedOn ?? step.reachedOn;
        const time = failedOn === null ? "" : ReviewTime.parse(failedOn).formatted(now);
        if (time === "") {
            return `Failed: ${reason}`;
        }
        return `Failed at ${time}: ${reason}`;
    }

    private currentOutcome(): string | null {
        switch (this.step.state) {
            case StepState.Approved:
                return "approved";
            case StepState.Rejected:
                return "rejected";
            case StepState.Failed:
                return "failed";
            case StepState.Overridden:
                return "overridden";
            default:
                return null;
        }
    }

    private static getSkippedName(entry: ReviewAssignmentEntry): string {
        if (entry.userDisplayName === null) {
            return ReviewDetailsStep.SKIPPED_PERSON_LABEL;
        }
        const name = entry.userDisplayName.trim();
        if (name === "") {
            return ReviewDetailsStep.SKIPPED_PERSON_LABEL;
        }
        return name;
    }

    private static formatClock(iso: string): string {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) {
            return "";
        }
        return ReviewTime.fromDate(date).timeOfDay();
    }

    private static getSpan(startedOn: string, finishedOn: string | null): string {
        const started = ReviewDetailsStep.formatClock(startedOn);
        if (started === "") {
            return "";
        }
        if (finishedOn !== null) {
            const finished = ReviewDetailsStep.formatClock(finishedOn);
            if (finished !== "") {
                return `${started}–${finished}`;
            }
        }
        return `since ${started}`;
    }

    private static getOutcomeLabel(outcome: string | null): string {
        switch (outcome) {
            case null:
                return "Running";
            case "approved":
                return "Approved";
            case "rejected":
                return "Rejected";
            case "failed":
                return "Failed";
            case "overridden":
                return "Force published";
            default:
                return outcome;
        }
    }

    private static getOutcomeTone(outcome: string | null): AttemptOutcomeTone {
        switch (outcome) {
            case null:
                return "running";
            case "approved":
                return "approved";
            case "rejected":
                return "rejected";
            case "overridden":
                return "overridden";
            default:
                return "failed";
        }
    }

    private static toAttempt(row: AttemptRow): ReviewAttemptVm {
        let reason: string | null = null;
        if (row.reason !== null && row.reason.trim() !== "") {
            reason = row.reason.trim();
        }

        return {
            number: row.number,
            numberText: `#${row.number}`,
            span: ReviewDetailsStep.getSpan(row.startedOn, row.finishedOn),
            outcome: ReviewDetailsStep.getOutcomeLabel(row.outcome),
            outcomeTone: ReviewDetailsStep.getOutcomeTone(row.outcome),
            reason,
            taskId: row.taskId,
            showTaskLink: row.canViewStepRun && row.taskId !== null
        };
    }

    private static getSeverityLabel(severity: string): string {
        switch (severity) {
            case "error":
                return "Error";
            case "warning":
                return "Warning";
            case "info":
                return "Info";
            default:
                return severity;
        }
    }

    private static getSeverityVariant(severity: string): TargetReviewTagVariant {
        if (severity === "error") {
            return "destructive";
        }
        if (severity === "warning") {
            return "warning";
        }
        return "neutral-light";
    }

    private static getFieldName(fieldPath: string, fieldLabels: ReviewFieldLabels): string {
        const [fieldId, ...rest] = fieldPath.split(".");
        // Own keys only: the path comes from the AI, so "constructor" must not hit Object.prototype.
        const known = Object.hasOwn(fieldLabels, fieldId) && fieldLabels[fieldId] !== "";
        const label = known ? fieldLabels[fieldId] : fieldId;
        return [label, ...rest].join(" › ");
    }

    private static toIssueVm(
        issue: ReviewAiIssue,
        fieldLabels: ReviewFieldLabels
    ): ReviewAiIssueVm {
        let field = ReviewDetailsStep.WHOLE_CONTENT;
        if (issue.fieldPath !== null && issue.fieldPath.trim() !== "") {
            field = ReviewDetailsStep.getFieldName(issue.fieldPath, fieldLabels);
        }
        let suggestion = ReviewDetailsStep.NO_SUGGESTION;
        if (issue.suggestion !== null && issue.suggestion !== "") {
            suggestion = `Suggestion: ${issue.suggestion}`;
        }

        return {
            severityLabel: ReviewDetailsStep.getSeverityLabel(issue.severity),
            severityVariant: ReviewDetailsStep.getSeverityVariant(issue.severity),
            field,
            message: issue.message,
            suggestion
        };
    }

    private static isSameDay(first: Date, second: Date): boolean {
        return (
            first.getFullYear() === second.getFullYear() &&
            first.getMonth() === second.getMonth() &&
            first.getDate() === second.getDate()
        );
    }
}
