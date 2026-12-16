import { TargetReviewEditorRules } from "~/admin/review/presentation/targetReview/TargetReviewEditorRules.js";
import type { TargetReviewKind } from "~/admin/review/presentation/targetReview/abstractions.js";
import type { TargetReviewStatus } from "~/admin/review/presentation/targetReview/abstractions.js";
import type { BoundWorkflowPresenter } from "~/admin/review/presentation/boundWorkflow/abstractions.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import type { ListPublishRow } from "./ListPublishRow.js";

export interface RowPublishDisabledReasonParams {
    workflowStatus: BoundWorkflowPresenter.Status;
    reviewState: ReviewState | null;
    isUnpublished: boolean;
}

export interface SelectionPublishDisabledReasonParams {
    workflowStatus: BoundWorkflowPresenter.Status;
    rows: ListPublishRow[];
    allSelected: boolean;
    hasMore: boolean;
}

export class ListPublishGate {
    static forRow(params: RowPublishDisabledReasonParams): string | null {
        const rules = TargetReviewEditorRules.of({
            status: ListPublishGate.toStatus(params),
            reviewKind: ListPublishGate.toReviewKind(params.reviewState),
            isUnpublished: params.isUnpublished,
            canForcePublish: false
        });

        return rules.publishDisabledReason;
    }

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
