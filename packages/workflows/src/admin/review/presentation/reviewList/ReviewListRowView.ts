import type { ReviewListRow } from "~/admin/review/domain/types.js";
import type { ReviewActor } from "~/admin/review/domain/types.js";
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

    /*
     * The actions a list row offers: Task 13's `TargetReviewActions.of` over the server flags (D5, D54),
     * limited to start, take over, reassign, cancel and restart. Approve and reject are not list
     * actions (design: "Open the content to approve or reject"); request never applies to an existing
     * review.
     */
    static actions(row: ReviewListRow): TargetReviewActionVm[] {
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

    /*
     * The app binding of a row and what it gives the row: the content URL and the content type label.
     * An unbound namespace (or no provider) gives nothing, so its row has no link and no actions (R206).
     * Shared by the list and the widget presenters.
     */
    static binding(provider: IReviewRowProvider | null, row: ReviewListRow): ResolvedRowBinding {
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
        // An app without models (Website Builder) has no model id but still labels its content type.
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

    /*
     * A person is named; an AI or automation owner shows the step title, never the model or
     * automation behind it (QBZ-79). A step waiting in its team pool has no owner and reads
     * "Team pool" (README 8).
     */
    static ownerLabel(
        owner: ReviewActor | null,
        stepTitle: string | null,
        stepState: StepState | null
    ): string | null {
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

    // What the table shows of a review changed between two reads (QBZ-86: the row is highlighted).
    static hasChanged(previous: ReviewListRow, next: ReviewListRow): boolean {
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

    /*
     * Whether a row sorts after the last row a refetch returned. When the server says it has more,
     * such a row is not gone, the window just did not reach it. Equal values count as beyond (the row
     * stays rather than fading by mistake). Without a last row (an empty page that still has more)
     * nothing can be told, so the row is kept.
     */
    static isBeyondRefetchWindow(
        row: ReviewListRow,
        lastReturned: ReviewListRow | null,
        sort: ReviewListSort
    ): boolean {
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

    // The title as the server sorts it, near enough: trimmed and lower-cased.
    private static toTitleKey(row: ReviewListRow): string {
        return row.title.trim().toLocaleLowerCase();
    }
}
