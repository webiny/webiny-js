import type { Review } from "~/admin/review/domain/types.js";
import type { ReviewStep } from "~/admin/review/domain/types.js";
import type { ReviewWithFlags } from "~/admin/review/domain/types.js";
import type { ReviewStepRunInfo } from "~/admin/review/domain/types.js";
import { ReviewTime } from "~/admin/review/presentation/time/ReviewTime.js";
import { ReviewDetailsStep } from "./ReviewDetailsStep.js";
import { TargetReviewActions } from "~/admin/review/presentation/targetReview/TargetReviewActions.js";
import { ReviewStateTag } from "~/admin/review/presentation/targetReview/ReviewStateTag.js";
import type { ReviewDetailsHeaderVm } from "./abstractions.js";
import type { ReviewDetailsStatus } from "./abstractions.js";
import type { ReviewStepRunPanelVm } from "./abstractions.js";
import type { ReviewDetailsPresenter } from "./abstractions.js";
import type { ReviewFieldLabels } from "./abstractions.js";
import type { ReviewStepRunPanelRowVm } from "./abstractions.js";
import type { TargetReviewOpenAction } from "../targetReview/abstractions.js";
import type { TargetReviewActionVm } from "../targetReview/abstractions.js";
import type { TargetReviewTag } from "../targetReview/abstractions.js";
import { RevisionId } from "~/shared/review/RevisionId.js";
import { REVIEW_STATE_LABELS } from "../targetReview/reviewStateLabels.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";

export interface ReviewDetailsViewModelInput {
    status: ReviewDetailsStatus;
    review: ReviewWithFlags | null;
    error: string | null;
    openAction: TargetReviewOpenAction | null;
    canViewStepRun: boolean;
    stepRun: ReviewStepRunPanelVm;
    now: Date;
    fieldLabels: ReviewFieldLabels;
    contentTypeLabel: string | null;
    contentUrl: string | null;
}

export interface StepRunPanelInput {
    open: boolean;
    loading: boolean;
    error: string | null;
    info: ReviewStepRunInfo | null;
}

export const STEP_RUN_PANEL_TITLE = "Background task";

export const STEP_RUN_GONE_TEXT = "This task is no longer available.";

export class ReviewDetailsViewModel {
    private static readonly BARE_TIME = /^\d{2}:\d{2}$/;

    private static readonly YESTERDAY_TIME = /^Yesterday (\d{2}:\d{2})$/;

    private static readonly DATE_TIME = /^(.+), (\d{2}:\d{2})$/;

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
        let requestedText = ReviewTime.parse(review.createdOn).formatted(now);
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
            requestedTitle: ReviewTime.parse(review.createdOn).full()
        };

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
                return ReviewDetailsStep.of(step).vm({
                    now,
                    canViewStepRun,
                    fieldLabels,
                    expandedStepId,
                    cancelled
                });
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

    private static getCancelledText(review: Review): string {
        let who = "Someone";
        if (review.cancelledBy !== null) {
            const name = review.cancelledBy.displayName.trim();
            if (name !== "") {
                who = name;
            }
        }
        const date = ReviewTime.parse(review.lastChangedOn).full();
        if (date === "") {
            return `This review was cancelled by ${who}.`;
        }
        return `This review was cancelled by ${who} on ${date}.`;
    }

    private static getOverriddenText(review: Review): string {
        let who = "Someone";
        if (review.overriddenBy !== null) {
            const name = review.overriddenBy.displayName.trim();
            if (name !== "") {
                who = name;
            }
        }
        const date =
            review.overriddenOn === null ? "" : ReviewTime.parse(review.overriddenOn).full();
        if (date === "") {
            return `This review was force published by ${who}.`;
        }
        return `This review was force published by ${who} on ${date}.`;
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

    private static getRows(info: ReviewStepRunInfo): ReviewStepRunPanelRowVm[] {
        const rows: ReviewStepRunPanelRowVm[] = [
            { label: "Status", value: ReviewDetailsViewModel.getStatusLabel(info.status) }
        ];

        if (info.startedOn !== null) {
            const started = ReviewTime.parse(info.startedOn).full();
            if (started !== "") {
                rows.push({ label: "Started", value: started });
            }
        }
        if (info.finishedOn !== null) {
            const finished = ReviewTime.parse(info.finishedOn).full();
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
