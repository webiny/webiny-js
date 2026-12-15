import { TargetReviewEditorRules } from "~/admin/review/presentation/targetReview/TargetReviewEditorRules.js";
import type { TargetReviewKind } from "~/admin/review/presentation/targetReview/abstractions.js";
import type { TargetReviewStatus } from "~/admin/review/presentation/targetReview/abstractions.js";
import type { BoundWorkflowPresenter } from "~/admin/review/presentation/boundWorkflow/abstractions.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import type { ListPublishRow } from "./ListPublishRow.js";

export interface RowPublishDisabledReasonParams {
    workflowStatus: BoundWorkflowPresenter.Status;
    // The row's `system.workflow.reviewState`: `null` for no review.
    reviewState: ReviewState | null;
    // The revision was published before and is not published now.
    isUnpublished: boolean;
}

export interface SelectionPublishDisabledReasonParams {
    workflowStatus: BoundWorkflowPresenter.Status;
    // The selected rows the list has loaded.
    rows: ListPublishRow[];
    // Every row of the list is selected, also the ones not loaded yet.
    allSelected: boolean;
    // The list has rows that are not loaded yet.
    hasMore: boolean;
}

export class ListPublishGate {
    /*
     * Why a content list row may not be published, by the editor's own rules (`TargetReviewEditorRules.of`), from
     * what the list already has: the row's review state and whether its namespace is bound to a
     * workflow. `null` means publishing is allowed. Shared by the Headless CMS and Website Builder
     * lists. Pure.
     */
    static forRow(params: RowPublishDisabledReasonParams): string | null {
        const rules = TargetReviewEditorRules.of({
            status: ListPublishGate.toStatus(params),
            reviewKind: ListPublishGate.toReviewKind(params.reviewState),
            isUnpublished: params.isUnpublished,
            // Lists get no override (decision 8).
            canForcePublish: false
        });

        return rules.publishDisabledReason;
    }

    /*
     * Why the bulk "Publish" may not run: the first reason a selected row may not be published (the
     * row rule). A published row is skipped: its row action is "Unpublish". With every row selected
     * while some are not loaded yet, those are unknown, so a namespace that is not known to be unbound
     * blocks it as a row with no review would. `null` means it may run. Pure.
     */
    static forSelection(params: SelectionPublishDisabledReasonParams): string | null {
        const { workflowStatus, rows, allSelected, hasMore } = params;

        if (allSelected && hasMore && workflowStatus !== "unbound") {
            return ListPublishGate.forRow({
                workflowStatus,
                reviewState: null,
                isUnpublished: false
            });
        }

        for (const row of rows) {
            if (row.isPublished) {
                continue;
            }
            const reason = ListPublishGate.forRow({
                workflowStatus,
                reviewState: row.reviewState,
                isUnpublished: row.isUnpublished
            });

            if (reason !== null) {
                return reason;
            }
        }

        return null;
    }

    // A cancelled review is no review (D75).
    private static toReviewKind(reviewState: ReviewState | null): TargetReviewKind {
        if (reviewState === ReviewState.InProgress) {
            return "inProgress";
        }
        if (reviewState === ReviewState.Approved) {
            return "approved";
        }
        if (reviewState === ReviewState.Overridden) {
            return "overridden";
        }
        if (reviewState === ReviewState.Rejected) {
            return "rejected";
        }
        return "none";
    }

    private static toStatus(params: RowPublishDisabledReasonParams): TargetReviewStatus {
        if (params.workflowStatus === "loading") {
            return "loading";
        }
        if (params.workflowStatus === "failed") {
            return "failed";
        }
        if (params.workflowStatus === "unbound") {
            return "noWorkflow";
        }
        if (ListPublishGate.toReviewKind(params.reviewState) === "none") {
            return "none";
        }
        return "active";
    }
}
