import type { Review } from "~/admin/review/domain/types.js";
import type { ReviewAssignmentEntry } from "~/admin/review/domain/types.js";
import type { ReviewStep } from "~/admin/review/domain/types.js";
import type { ReviewWithFlags } from "~/admin/review/domain/types.js";
import type { ReviewAiIssue } from "~/admin/review/domain/types.js";
import type { ReviewStepRunInfo } from "~/admin/review/domain/types.js";
import { ReviewTime } from "~/admin/review/presentation/time/ReviewTime.js";
import { TargetReviewStep } from "~/admin/review/presentation/targetReview/TargetReviewStep.js";
import { TargetReviewActions } from "~/admin/review/presentation/targetReview/TargetReviewActions.js";
import { ReviewStateTag } from "~/admin/review/presentation/targetReview/ReviewStateTag.js";
import { StepType } from "~/admin/domain/workflow/StepType.js";
import type { ReviewDetailsHeaderVm } from "./abstractions.js";
import type { ReviewDetailsSkippedVm } from "./abstractions.js";
import type { ReviewDetailsStatus } from "./abstractions.js";
import type { ReviewDetailsStepVm } from "./abstractions.js";
import type { ReviewStepRunPanelVm } from "./abstractions.js";
import type { ReviewDetailsPresenter } from "./abstractions.js";
import type { ReviewFieldLabels } from "./abstractions.js";
import type { ReviewAttemptVm } from "./abstractions.js";
import type { ReviewAiIssueVm } from "./abstractions.js";
import type { ReviewStepRunPanelRowVm } from "./abstractions.js";
import type { TargetReviewOpenAction } from "../targetReview/abstractions.js";
import type { TargetReviewActionVm } from "../targetReview/abstractions.js";
import type { TargetReviewTag } from "../targetReview/abstractions.js";
import type { TargetReviewTagVariant } from "../targetReview/abstractions.js";
import { RevisionId } from "~/shared/review/RevisionId.js";
import { REVIEW_STATE_LABELS } from "../targetReview/reviewStateLabels.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";
import type { AttemptOutcomeTone } from "./AttemptOutcomeTone.js";

export interface ReviewDetailsViewModelInput {
    status: ReviewDetailsStatus;
    review: ReviewWithFlags | null;
    error: string | null;
    openAction: TargetReviewOpenAction | null;
    // The viewer may open the background task of an attempt: workflows editor or reassign (R258).
    canViewStepRun: boolean;
    stepRun: ReviewStepRunPanelVm;
    now: Date;
    // Names the fields of AI issues (RD5); empty when the host has none.
    fieldLabels: ReviewFieldLabels;
    // The content type's label and the link to the content; `null` when the host has none.
    contentTypeLabel: string | null;
    contentUrl: string | null;
}

interface AttemptRow {
    number: number;
    startedOn: string;
    finishedOn: string | null;
    // The outcome of the attempt, `null` while it is running.
    outcome: string | null;
    reason: string | null;
    taskId: string | null;
    canViewStepRun: boolean;
}

export interface StepRunPanelInput {
    open: boolean;
    loading: boolean;
    error: string | null;
    info: ReviewStepRunInfo | null;
}

/*
 * The lead of a skipped entry while the server could not resolve a name (`userDisplayName` is
 * `null` or blank, R251). A raw user id is never shown.
 */
export const SKIPPED_PERSON_LABEL = "A person";

export const STEP_RUN_PANEL_TITLE = "Background task";

export const STEP_RUN_GONE_TEXT = "This task is no longer available.";

export class ReviewDetailsViewModel {
    private static readonly BARE_TIME = /^\d{2}:\d{2}$/;

    private static readonly YESTERDAY_TIME = /^Yesterday (\d{2}:\d{2})$/;

    private static readonly DATE_TIME = /^(.+), (\d{2}:\d{2})$/;

    // A step that was not finished when the review was cancelled shows a neutral Cancelled tag.
    private static readonly UNFINISHED_STATES: StepState[] = [
        StepState.Awaiting,
        StepState.InReview,
        StepState.Failed
    ];

    private static readonly CANCELLED_STEP_TAG: TargetReviewTag = {
        label: "Cancelled",
        variant: "neutral-base-outline"
    };

    // Only AI and automation steps have attempts (D82); a people step has one decision, not runs.
    private static readonly AUTOMATED_STEP_TYPES: string[] = ["ai", "automation"];

    private static readonly WHOLE_CONTENT = "Whole content";

    private static readonly NO_SUGGESTION = "—";

    /*
     * The render-ready view model of the drawer (R234). Pure. `now` is a parameter so times are
     * deterministic. A cancelled review keeps its header and keeps its steps read-only and loses actions (QBZ-1).
     */
    static build(input: ReviewDetailsViewModelInput): ReviewDetailsPresenter.ViewModel {
        const {
            status,
            review: withFlags,
            error,
            openAction,
            canViewStepRun,
            stepRun,
            now
        } = input;
        const { fieldLabels } = input;

        if (status !== "loaded" || withFlags === null) {
            return {
                status,
                header: null,
                steps: [],
                cancelledText: null,
                overriddenText: null,
                actions: [],
                error,
                openAction,
                reviewId: null,
                stepRun
            };
        }

        const review = withFlags.review;
        const stateTag = ReviewStateTag.forReview(review.state);
        // Only a finished review has a state tag; a cancelled one keeps its own.
        let headerTag: TargetReviewTag | null = stateTag;
        if (review.state === ReviewState.Cancelled) {
            headerTag = {
                label: REVIEW_STATE_LABELS[review.state],
                variant: "neutral-base-outline"
            };
        }
        const revision = RevisionId.from(review.targetRevisionId).displayNumber();
        let contentLabel = review.targetContext.title;
        if (revision !== null) {
            contentLabel = `${contentLabel} (#${revision})`;
        }
        if (input.contentTypeLabel) {
            contentLabel = `${input.contentTypeLabel} · ${contentLabel}`;
        }
        // The formatter returns a bare clock time, `Yesterday {time}` or `{date}, {time}` (follows the viewer's day boundary);
        // the requested line reads them as "today at", "yesterday at" and "on {date} at".
        let requestedText = ReviewTime.formatted(review.createdOn, now);
        if (ReviewDetailsViewModel.BARE_TIME.test(requestedText)) {
            requestedText = `today at ${requestedText}`;
        } else if (ReviewDetailsViewModel.YESTERDAY_TIME.test(requestedText)) {
            requestedText = requestedText.replace(
                ReviewDetailsViewModel.YESTERDAY_TIME,
                "yesterday at $1"
            );
        } else if (ReviewDetailsViewModel.DATE_TIME.test(requestedText)) {
            requestedText = requestedText.replace(ReviewDetailsViewModel.DATE_TIME, "on $1 at $2");
        }

        const header: ReviewDetailsHeaderVm = {
            title: review.title,
            stateTag: headerTag,
            contentLabel,
            contentUrl: input.contentUrl,
            requesterLine: `Requested by ${review.createdBy.displayName}`,
            requestedLine: `Requested ${requestedText}`,
            requestedTitle: ReviewTime.full(review.createdOn)
        };

        // A cancelled review is read-only: no step open by default and no actions.
        const cancelled = review.state === ReviewState.Cancelled;
        let expandedStepId: string | null = null;
        if (!cancelled) {
            expandedStepId = ReviewDetailsViewModel.expandedStepId(review.steps);
        }
        let actions: TargetReviewActionVm[] = [];
        let cancelledText: string | null = null;
        let overriddenText: string | null = null;
        if (review.state === ReviewState.Overridden) {
            overriddenText = ReviewDetailsViewModel.getOverriddenText(review);
        }
        if (cancelled) {
            cancelledText = ReviewDetailsViewModel.getCancelledText(review);
        } else {
            actions = TargetReviewActions.of({
                flags: withFlags.flags,
                stepId: review.currentStepId,
                canRequest: false,
                requestBlockReason: null
            });
        }

        return {
            status,
            header,
            steps: review.steps.map(step => {
                return ReviewDetailsViewModel.getStepVm(
                    step,
                    now,
                    canViewStepRun,
                    fieldLabels,
                    expandedStepId,
                    cancelled
                );
            }),
            cancelledText,
            overriddenText,
            actions,
            error: null,
            openAction,
            reviewId: review.id,
            stepRun
        };
    }

    /*
     * The attempts of an AI or automation step, oldest first (R261): every `runs[]` record, then the
     * current attempt as the last row when the step has started and is running or has an outcome.
     * `canViewStepRun` is the operator rule (R258): the task link shows only with it and only for a
     * row with a task id. A people step lists nothing. Pure.
     */
    static attempts(step: ReviewStep, canViewStepRun: boolean): ReviewAttemptVm[] {
        if (!ReviewDetailsViewModel.AUTOMATED_STEP_TYPES.includes(step.type)) {
            return [];
        }

        const attempts = step.runs.map((run, index) => {
            return ReviewDetailsViewModel.toAttempt({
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
        const hasOutcome = ReviewDetailsViewModel.getCurrentOutcome(step) !== null;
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
        const current = ReviewDetailsViewModel.toAttempt({
            number: step.runs.length + 1,
            startedOn: step.startedOn,
            finishedOn,
            outcome: ReviewDetailsViewModel.getCurrentOutcome(step),
            reason,
            taskId: step.taskId,
            canViewStepRun
        });
        attempts.push(current);
        return attempts;
    }

    // The issues an AI step reported, in the design's table cells (R264). Pure.
    static aiIssues(step: ReviewStep, fieldLabels: ReviewFieldLabels): ReviewAiIssueVm[] {
        return step.issues.map(issue => ReviewDetailsViewModel.toIssueVm(issue, fieldLabels));
    }

    /*
     * "Reached 6 Oct, 10:41 · started 11:05 · finished 11:20" (QBZ-54): the date once when start and
     * finish fall on the day of "reached". `null` for a step that was not reached or whose reached
     * date is unparsable; an unparsable started or finished date is left out. Pure.
     */
    static stepTimes(step: ReviewStep, now: Date): string | null {
        if (step.reachedOn === null) {
            return null;
        }

        const reached = new Date(step.reachedOn);
        const reachedText = ReviewTime.formatted(step.reachedOn, now);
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
            if (ReviewDetailsViewModel.isSameDay(date, reached)) {
                const time = ReviewTime.timeOfDay(date);
                text += ` · ${label} ${time}`;
                return;
            }
            const formatted = ReviewTime.formatted(iso, now);
            if (formatted === "") {
                return;
            }
            text += ` · ${label} ${formatted}`;
        });

        return text;
    }

    /*
     * The hover text of a step's "Times" line: every event with its full date, time and timezone.
     * `null` for a step that was not reached or whose reached date is unparsable; an unparsable
     * started or finished date is left out. Pure.
     */
    static stepTimesTitle(step: ReviewStep): string | null {
        if (step.reachedOn === null) {
            return null;
        }

        const reached = ReviewTime.full(step.reachedOn);
        if (reached === "") {
            return null;
        }
        const parts = [`Reached ${reached}`];
        if (step.startedOn !== null) {
            const started = ReviewTime.full(step.startedOn);
            if (started !== "") {
                parts.push(`Started ${started}`);
            }
        }
        if (step.finishedOn !== null) {
            const finished = ReviewTime.full(step.finishedOn);
            if (finished !== "") {
                parts.push(`Finished ${finished}`);
            }
        }
        return parts.join(" · ");
    }

    /*
     * "Why this owner" (design prototype, D127): hidden for AI and automation owners (R216, QBZ-63)
     * and for a step without an assignment. A rule id is not a name, so a rule reads "Assigned by a
     * routing rule". Pure.
     */
    static whyOwner(step: ReviewStep): string | null {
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

    /*
     * The step the drawer opens by default: the one in review or awaiting its owner, else the step
     * that stopped the review (rejected, failed or force published), else the last approved one. `null` before any
     * step was reached. A problem is never collapsed away: the stopping step is always the open one.
     */
    static expandedStepId(steps: ReviewStep[]): string | null {
        const active = steps.find(
            step => step.state === StepState.InReview || step.state === StepState.Awaiting
        );
        if (active) {
            return active.id;
        }
        const stopped = steps.find(
            step =>
                step.state === StepState.Rejected ||
                step.state === StepState.Failed ||
                step.state === StepState.Overridden
        );
        if (stopped) {
            return stopped.id;
        }
        const approved = steps.filter(step => step.state === StepState.Approved);
        if (approved.length > 0) {
            return approved[approved.length - 1].id;
        }
        return null;
    }

    /*
     * The render-ready task panel (R264): closed, loading, an error, "gone" (the task record no longer
     * exists, the use case returned `null`) or the rows of the task. The task id, the outcome, the
     * input, output and logs are never part of it (R146). Pure.
     */
    static stepRunPanel(input: StepRunPanelInput): ReviewStepRunPanelVm {
        if (!input.open) {
            return { open: false, loading: false, error: null, gone: false, rows: [] };
        }
        if (input.loading) {
            return { open: true, loading: true, error: null, gone: false, rows: [] };
        }
        if (input.error !== null) {
            return { open: true, loading: false, error: input.error, gone: false, rows: [] };
        }
        if (input.info === null) {
            return { open: true, loading: false, error: null, gone: true, rows: [] };
        }
        return {
            open: true,
            loading: false,
            error: null,
            gone: false,
            rows: ReviewDetailsViewModel.getRows(input.info)
        };
    }

    // The reason of a failed step has its own field and box (`failedReason`), not a quoted comment.
    private static getComment(step: ReviewStep): string | null {
        if (step.state === StepState.Failed) {
            return null;
        }
        const comment = step.comment ? step.comment.trim() : "";
        if (comment !== "") {
            const owner = TargetReviewStep.ownerLabel(step);
            return `${owner}: “${comment}”`;
        }
        if (step.state === StepState.Rejected) {
            return TargetReviewStep.rejectionText(step);
        }
        return null;
    }

    private static getSkippedName(entry: ReviewAssignmentEntry): string {
        if (entry.userDisplayName === null) {
            return SKIPPED_PERSON_LABEL;
        }
        const name = entry.userDisplayName.trim();
        if (name === "") {
            return SKIPPED_PERSON_LABEL;
        }
        return name;
    }

    // "This review was cancelled by Nina Cole on Tue 6 Oct 2026, 14:20 CEST." The date comes from
    // the full formatter of the hover texts; an unparsable date drops the "on" part.
    private static getCancelledText(review: Review): string {
        let who = "Someone";
        if (review.cancelledBy !== null) {
            const name = review.cancelledBy.displayName.trim();
            if (name !== "") {
                who = name;
            }
        }
        const date = ReviewTime.full(review.lastChangedOn);
        if (date === "") {
            return `This review was cancelled by ${who}.`;
        }
        return `This review was cancelled by ${who} on ${date}.`;
    }

    // "This review was force published by Maja Kos on Tue 6 Oct 2026, 14:20 CEST." Same formatting as
    // the cancelled text; the date is the time of the force publish.
    private static getOverriddenText(review: Review): string {
        let who = "Someone";
        if (review.overriddenBy !== null) {
            const name = review.overriddenBy.displayName.trim();
            if (name !== "") {
                who = name;
            }
        }
        const date = review.overriddenOn === null ? "" : ReviewTime.full(review.overriddenOn);
        if (date === "") {
            return `This review was force published by ${who}.`;
        }
        return `This review was force published by ${who} on ${date}.`;
    }

    private static getSkipped(step: ReviewStep): ReviewDetailsSkippedVm[] | null {
        if (step.assignments === null) {
            return null;
        }
        const skipped = step.assignments
            .filter(entry => entry.kind === "skip")
            .map(entry => {
                return {
                    id: entry.id,
                    name: ReviewDetailsViewModel.getSkippedName(entry),
                    reason: entry.reason ? entry.reason : ""
                };
            });
        if (skipped.length === 0) {
            return null;
        }
        return skipped;
    }

    // "Failed at 10:05: reason", the time in the format of the Times row (DS 2.0). Without a usable
    // time the message reads "Failed: reason".
    private static getFailedReason(step: ReviewStep, now: Date): string | null {
        if (step.state !== StepState.Failed) {
            return null;
        }
        const reason = step.comment ? step.comment.trim() : "";
        if (reason === "") {
            return null;
        }
        const failedOn = step.finishedOn ?? step.startedOn ?? step.reachedOn;
        const time = failedOn === null ? "" : ReviewTime.formatted(failedOn, now);
        if (time === "") {
            return `Failed: ${reason}`;
        }
        return `Failed at ${time}: ${reason}`;
    }

    private static getStepVm(
        step: ReviewStep,
        now: Date,
        canViewStepRun: boolean,
        fieldLabels: ReviewFieldLabels,
        expandedStepId: string | null,
        cancelled: boolean
    ): ReviewDetailsStepVm {
        let running = TargetReviewStep.isRunning(step);
        let tag = ReviewStateTag.forStep(step.state, running);
        const stepCancelled =
            cancelled && ReviewDetailsViewModel.UNFINISHED_STATES.includes(step.state);
        if (stepCancelled) {
            running = false;
            tag = ReviewDetailsViewModel.CANCELLED_STEP_TAG;
        }
        const reached = step.state !== StepState.Pending;
        let ownerLine: string | null = null;
        if (reached) {
            ownerLine = TargetReviewStep.ownerLabel(step);
        }
        return {
            stepId: step.id,
            expanded: step.id === expandedStepId,
            title: step.title,
            color: step.color,
            typeLabel: StepType.withTitle(step.type, step.typeTitle).label,
            state: step.state,
            stateLabel: tag.label,
            stateVariant: tag.variant,
            ownerLine,
            whyOwner: ReviewDetailsViewModel.whyOwner(step),
            times: ReviewDetailsViewModel.stepTimes(step, now),
            timesTitle: ReviewDetailsViewModel.stepTimesTitle(step),
            comment: ReviewDetailsViewModel.getComment(step),
            skipped: ReviewDetailsViewModel.getSkipped(step),
            running,
            cancelled: stepCancelled,
            failedReason: ReviewDetailsViewModel.getFailedReason(step, now),
            attempts: ReviewDetailsViewModel.attempts(step, canViewStepRun),
            issues: ReviewDetailsViewModel.aiIssues(step, fieldLabels)
        };
    }

    private static formatClock(iso: string): string {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) {
            return "";
        }
        return ReviewTime.timeOfDay(date);
    }

    // "10:00–10:05", or "since 10:00" while the attempt has no end (R261).
    private static getSpan(startedOn: string, finishedOn: string | null): string {
        const started = ReviewDetailsViewModel.formatClock(startedOn);
        if (started === "") {
            return "";
        }
        if (finishedOn !== null) {
            const finished = ReviewDetailsViewModel.formatClock(finishedOn);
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
            span: ReviewDetailsViewModel.getSpan(row.startedOn, row.finishedOn),
            outcome: ReviewDetailsViewModel.getOutcomeLabel(row.outcome),
            outcomeTone: ReviewDetailsViewModel.getOutcomeTone(row.outcome),
            reason,
            taskId: row.taskId,
            showTaskLink: row.canViewStepRun && row.taskId !== null
        };
    }

    private static getCurrentOutcome(step: ReviewStep): string | null {
        switch (step.state) {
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

    // The first path segment is the field id: it takes the field's label; the rest stays as is.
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
        let field = ReviewDetailsViewModel.WHOLE_CONTENT;
        if (issue.fieldPath !== null && issue.fieldPath.trim() !== "") {
            field = ReviewDetailsViewModel.getFieldName(issue.fieldPath, fieldLabels);
        }
        let suggestion = ReviewDetailsViewModel.NO_SUGGESTION;
        if (issue.suggestion !== null && issue.suggestion !== "") {
            suggestion = `Suggestion: ${issue.suggestion}`;
        }

        return {
            severityLabel: ReviewDetailsViewModel.getSeverityLabel(issue.severity),
            severityVariant: ReviewDetailsViewModel.getSeverityVariant(issue.severity),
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

    private static getStatusLabel(status: string): string {
        switch (status) {
            case "pending":
                return "Pending";
            case "running":
                return "Running";
            case "done":
                return "Done";
            case "failed":
                return "Failed";
            case "aborted":
                return "Aborted";
            default:
                return status;
        }
    }

    // A row without a value is left out: there is no copy for an empty value (R264).
    private static getRows(info: ReviewStepRunInfo): ReviewStepRunPanelRowVm[] {
        const rows: ReviewStepRunPanelRowVm[] = [
            { label: "Status", value: ReviewDetailsViewModel.getStatusLabel(info.status) }
        ];

        if (info.startedOn !== null) {
            const started = ReviewTime.full(info.startedOn);
            if (started !== "") {
                rows.push({ label: "Started", value: started });
            }
        }
        if (info.finishedOn !== null) {
            const finished = ReviewTime.full(info.finishedOn);
            if (finished !== "") {
                rows.push({ label: "Finished", value: finished });
            }
        }
        rows.push({ label: "Iterations", value: String(info.iterations) });
        if (info.reason !== null && info.reason.trim() !== "") {
            rows.push({ label: "Reason", value: info.reason.trim() });
        }
        return rows;
    }
}
