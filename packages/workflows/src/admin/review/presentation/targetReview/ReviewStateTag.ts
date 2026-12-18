import type { TargetReviewTag } from "./abstractions.js";
import type { TargetReviewTagIcon } from "./abstractions.js";
import type { TargetReviewTagVariant } from "./abstractions.js";
import { REVIEW_STATE_LABELS } from "./reviewStateLabels.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";
import type { ReviewListRow } from "~/admin/review/domain/types.js";

export interface RowStateTag {
    label: string | null;
    variant: TargetReviewTagVariant;
    icon?: TargetReviewTagIcon;
}

export class ReviewStateTag {
    private static readonly NEUTRAL_VARIANT: TargetReviewTagVariant = "neutral-base-outline";

    static forReview(state: ReviewState): TargetReviewTag | null {
        switch (state) {
            case ReviewState.Approved:
                return { label: REVIEW_STATE_LABELS[state], variant: "success-light" };
            case ReviewState.Rejected:
                return { label: REVIEW_STATE_LABELS[state], variant: "destructive" };
            case ReviewState.Overridden:
                return { label: REVIEW_STATE_LABELS[state], variant: "warning-light" };
            default:
                return null;
        }
    }

    static forStep(state: StepState, running = false): TargetReviewTag {
        switch (state) {
            case StepState.Awaiting:
                return { label: "Awaiting", variant: "warning-light", icon: "hourglass_empty" };
            case StepState.InReview:
                if (running) {
                    return { label: "Running", variant: "accent-light", icon: "progress_activity" };
                }
                return { label: "In review", variant: "accent-light", icon: "rate_review" };
            case StepState.Approved:
                return { label: "Approved", variant: "success-light" };
            case StepState.Rejected:
                return { label: "Rejected", variant: "destructive" };
            case StepState.Failed:
                return { label: "Failed", variant: "destructive-light", icon: "sync_problem" };
            case StepState.Overridden:
                return { label: "Force published", variant: "warning-light" };
            default:
                return { label: "Pending", variant: "neutral-base-outline" };
        }
    }

    static forRow(row: ReviewListRow): RowStateTag {
        if (!row.stepState) {
            return { label: null, variant: ReviewStateTag.NEUTRAL_VARIANT };
        }
        const tag = ReviewStateTag.forStep(row.stepState);
        return { label: tag.label, variant: tag.variant, icon: tag.icon };
    }
}
