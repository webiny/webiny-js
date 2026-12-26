import type { ReviewListRow } from "~/admin/review/domain/types.js";
import type { TargetReviewActionVm } from "~/admin/review/presentation/targetReview/abstractions.js";
import { TargetReviewActions } from "~/admin/review/presentation/targetReview/TargetReviewActions.js";
import type React from "react";
import type { ReviewContentRef } from "~/admin/review/content/IReviewContentAdapter.js";
import type { IReviewRowBinding } from "./abstractions.js";
import type { IReviewRowProvider } from "./abstractions.js";
import { StepState } from "~/shared/review/StepState.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";

export interface ResolvedRowBinding {
    binding: IReviewRowBinding | null;
    contentUrl: string | null;
    contentTypeLabel: string | null;
    contentTypeIcon: React.ReactNode;
}

export class ReviewListRowView {
    private static readonly LABELS: Record<ReviewState, string> = {
        [ReviewState.InProgress]: "In progress",
        [ReviewState.Approved]: "Approved",
        [ReviewState.Rejected]: "Rejected",
        [ReviewState.Cancelled]: "Cancelled",
        [ReviewState.Overridden]: "Force published"
    };

    private constructor(private readonly row: ReviewListRow) {}

    static of(row: ReviewListRow): ReviewListRowView {
        return new ReviewListRowView(row);
    }

    actions(): TargetReviewActionVm[] {
        const row = this.row;
        const actions = TargetReviewActions.of({
            flags: row.flags,
            stepId: row.stepId,
            canRequest: false,
            requestBlockReason: null
        });

        return actions.filter(action => {
            return (
                action.kind === "start" ||
                action.kind === "takeOver" ||
                action.kind === "reassign" ||
                action.kind === "cancel" ||
                action.kind === "restart"
            );
        });
    }

    binding(provider: IReviewRowProvider | null): ResolvedRowBinding {
        const row = this.row;
        const binding = provider ? provider.getBinding(row.namespace) : null;
        if (!binding) {
            return {
                binding: null,
                contentUrl: null,
                contentTypeLabel: null,
                contentTypeIcon: null
            };
        }

        const ref: ReviewContentRef = {
            namespace: row.namespace,
            targetId: row.targetId,
            targetRevisionId: row.targetRevisionId,
            contentTypeId: row.contentTypeId
        };

        let contentTypeLabel: string | null = null;
        let contentTypeIcon: React.ReactNode = null;
        contentTypeLabel = binding.getContentTypeLabel(row.contentTypeId);
        if (row.contentTypeId) {
            contentTypeIcon = binding.renderContentTypeIcon(row.contentTypeId);
        }

        return {
            binding,
            contentUrl: binding.getContentUrl(ref),
            contentTypeLabel,
            contentTypeIcon
        };
    }

    ownerLabel(): string | null {
        const owner = this.row.owner;
        const stepTitle = this.row.stepTitle;
        const stepState = this.row.stepState;
        if (!owner) {
            if (stepState === StepState.Awaiting) {
                return "Team pool";
            }
            return null;
        }
        if (owner.type === "user") {
            return owner.displayName;
        }
        return stepTitle ?? owner.displayName;
    }

    static stateLabel(state: ReviewState): string {
        return ReviewListRowView.LABELS[state];
    }

    hasChangedFrom(previous: ReviewListRow): boolean {
        const next = this.row;
        const previousOwner = previous.owner ? previous.owner.id : null;
        const nextOwner = next.owner ? next.owner.id : null;

        return (
            previous.stepId !== next.stepId ||
            previous.stepState !== next.stepState ||
            previous.reviewState !== next.reviewState ||
            previousOwner !== nextOwner ||
            previous.lastChangedOn !== next.lastChangedOn
        );
    }

    isBeyondRefetchWindow(lastReturned: ReviewListRow | null, sort: ReviewListSort): boolean {
        const row = this.row;
        if (!lastReturned) {
            return true;
        }

        if (sort === "title_ASC") {
            return ReviewListRowView.toTitleKey(row) >= ReviewListRowView.toTitleKey(lastReturned);
        }
        if (sort === "title_DESC") {
            return ReviewListRowView.toTitleKey(row) <= ReviewListRowView.toTitleKey(lastReturned);
        }
        const rowTime = new Date(row.lastChangedOn).getTime();
        const lastTime = new Date(lastReturned.lastChangedOn).getTime();
        if (sort === "lastChangedOn_ASC") {
            return rowTime >= lastTime;
        }
        return rowTime <= lastTime;
    }

    private static toTitleKey(row: ReviewListRow): string {
        return row.title.trim().toLocaleLowerCase();
    }
}
