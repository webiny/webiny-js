import type { ReviewWithFlags } from "~/admin/review/domain/types.js";
import type { TargetReviewFailureKind } from "./abstractions.js";
import type { ReviewContentNoticeVm } from "./abstractions.js";
import type { TargetReviewOpenAction } from "./abstractions.js";
import type { TargetReviewStatus } from "./abstractions.js";
import type { TargetReviewTag } from "./abstractions.js";
import type { TargetReviewTile } from "./abstractions.js";
import type { TargetReviewPresenter } from "./abstractions.js";
import { TargetReviewFacts } from "~/admin/review/presentation/targetReview/TargetReviewFacts.js";
import { TargetReviewEditorRules } from "~/admin/review/presentation/targetReview/TargetReviewEditorRules.js";
import { TargetReviewActions } from "~/admin/review/presentation/targetReview/TargetReviewActions.js";
import { TargetReviewMessage } from "~/admin/review/presentation/targetReview/TargetReviewMessage.js";
import { ReviewStateTag } from "~/admin/review/presentation/targetReview/ReviewStateTag.js";
import { TargetReviewStep } from "~/admin/review/presentation/targetReview/TargetReviewStep.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";

export interface TargetReviewViewModelInput {
    status: TargetReviewStatus;
    failureKind: TargetReviewFailureKind | null;
    review: ReviewWithFlags | null;
    canRequest: boolean;
    isPublished: boolean;
    isUnpublished: boolean;
    canForcePublish: boolean;
    viewerTeamIds: string[];
    namespace: string;
    targetRevisionId: string;
    busy: boolean;
    openAction: TargetReviewOpenAction | null;
    contentNotice: ReviewContentNoticeVm | null;
    requestBlockReason: string | null;
}

export class TargetReviewViewModel {
    /*
     * Builds the render-ready view model of the bar from the presenter's private state (R234). Pure:
     * every rule lives in the small functions it calls, so the presenter only holds state.
     */
    static build(input: TargetReviewViewModelInput): TargetReviewPresenter.ViewModel {
        const withFlags = input.status === "active" ? input.review : null;
        const review = withFlags ? withFlags.review : null;
        const flags = withFlags ? withFlags.flags : null;
        const display = review ? TargetReviewFacts.displayStep(review) : null;

        const reviewKind = TargetReviewFacts.kind(input.status, review);
        const rules = TargetReviewEditorRules.of({
            status: input.status,
            reviewKind,
            isUnpublished: input.isUnpublished,
            canForcePublish: input.canForcePublish
        });

        const text = TargetReviewMessage.of({
            status: input.status,
            failureKind: input.failureKind,
            review,
            flags,
            isPublished: input.isPublished,
            isUnpublished: input.isUnpublished,
            isForcePublish: rules.isForcePublish,
            viewerTeamIds: input.viewerTeamIds
        });

        let actions = TargetReviewActions.of({
            flags,
            stepId: null,
            canRequest: false,
            requestBlockReason: null
        });
        if (input.status === "none") {
            // A published revision with no review (legacy or force published): the
            // bar tells the viewer to create a new revision, so it offers no review of this one.
            const canRequest = input.canRequest && !input.isPublished;
            actions = TargetReviewActions.of({
                flags: null,
                stepId: null,
                canRequest,
                requestBlockReason: input.requestBlockReason
            });
        }
        if (review) {
            const stepId = display ? display.step.id : null;
            actions = TargetReviewActions.of({
                flags,
                stepId,
                canRequest: false,
                requestBlockReason: null
            });
        }

        let stepMeta: string | null = null;
        let stepColor: string | null = null;
        let ownerName: string | null = null;
        let stepStateTag: TargetReviewTag | null = null;
        let stepStateTooltip: string | null = null;
        // A finished review has no step line, step tag or owner: its message and tag say it all.
        if (display && review && review.state === ReviewState.InProgress) {
            const running = TargetReviewStep.isRunning(display.step);
            stepMeta = `Step ${display.index + 1} of ${display.total}: ${display.step.title}`;
            ownerName = TargetReviewStep.ownerLabel(display.step);
            stepColor = display.step.color;
            stepStateTag = ReviewStateTag.forStep(display.step.state, running);
            stepStateTooltip = TargetReviewStep.tagTooltip(display.step);
        }

        return {
            status: input.status,
            failureKind: input.failureKind,
            reviewKind,
            namespace: input.namespace,
            targetRevisionId: input.targetRevisionId,
            message: text.message,
            lockText: text.lockText,
            tile: TargetReviewViewModel.getTile(input),
            stateTag: review ? ReviewStateTag.forReview(review.state) : null,
            stepStateTag,
            stepStateTooltip,
            stepMeta,
            stepColor,
            ownerName,
            progress: review ? TargetReviewFacts.progress(review) : null,
            actions,
            allowsEditing: rules.allowsEditing,
            allowsPublishing: rules.allowsPublishing,
            isForcePublish: rules.isForcePublish,
            allowsScheduling: rules.allowsScheduling,
            publishDisabledReason: rules.publishDisabledReason,
            moveDisabledReason: rules.moveDisabledReason,
            reviewId: review ? review.id : null,
            openAction: input.openAction,
            busy: input.busy,
            contentNotice: input.contentNotice
        };
    }

    private static getTile(input: TargetReviewViewModelInput): TargetReviewTile {
        if (input.status === "failed") {
            return "sync_problem";
        }
        if (input.status !== "active" || input.review === null) {
            return "rule";
        }

        const review = input.review.review;
        if (review.state === ReviewState.Approved || review.state === ReviewState.Overridden) {
            return "check_circle";
        }
        if (review.state === ReviewState.Rejected) {
            return "cancel";
        }

        const display = TargetReviewFacts.displayStep(review);
        if (display && display.step.state === StepState.Awaiting) {
            return "hourglass_empty";
        }
        if (display && display.step.state === StepState.Failed) {
            return "sync_problem";
        }
        return "rate_review";
    }
}
