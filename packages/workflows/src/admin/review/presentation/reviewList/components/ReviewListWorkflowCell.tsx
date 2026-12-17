import React from "react";
import type { ReviewListRowVm } from "../abstractions.js";
import type { TargetReviewTag } from "~/admin/review/presentation/targetReview/abstractions.js";
import { WorkflowStatus } from "~/admin/review/presentation/components/WorkflowStatus.js";

export interface ReviewListWorkflowCellProps {
    row: ReviewListRowVm;
}

export const ReviewListWorkflowCell = ({ row }: ReviewListWorkflowCellProps) => {
    let stepState: TargetReviewTag | null = null;
    if (row.stepStateLabel) {
        stepState = { label: row.stepStateLabel, variant: row.stepStateVariant };
    }

    return (
        <WorkflowStatus
            step={row.stepTitle}
            stepColor={row.stepColor}
            state={stepState}
            owner={row.ownerLabel}
        />
    );
};
