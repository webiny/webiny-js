import type { TargetReviewTag } from "./abstractions.js";
import type { TargetReviewTagIcon } from "./abstractions.js";
import type { TargetReviewTagVariant } from "./abstractions.js";
import { REVIEW_STATE_LABELS } from "./reviewStateLabels.js";
import { ReviewState } from "~/shared/review/ReviewState.js";
import { StepState } from "~/shared/review/StepState.js";
import type { ReviewListRow } from "~/admin/review/domain/types.js";

export interface RowStateTag {
    // The step-state label, or null when the row has no step state.
    label: string | null;
    variant: TargetReviewTagVariant;
    icon?: TargetReviewTagIcon;
}

export class ReviewStateTag {
    private static readonly NEUTRAL_VARIANT: TargetReviewTagVariant = "neutral-base-outline";

    // The review state tag, shown on a finished review only: an open review shows its step tag instead.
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

    /*
     * The six step states, each visibly distinct (README 1, UI-13). A failed step is the light
     * destructive tag (R239, Q24); a rejected step is the red tag the rejected review uses. A running
     * step (`running` true, R263) is the In review treatment with the label `Running` and the
     * `progress_activity` icon, and a failed step keeps the `sync_problem` icon (R263); `running` only
     * matters for the `inReview` state, so the rows of the lists, which do not know the step owner, pass nothing.
     */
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

    /*
     * The step-state tag of a review list row. A row without a step state has no label and the
     * neutral variant.
     */
    static forRow(row: ReviewListRow): RowStateTag {
        if (!row.stepState) {
            return { label: null, variant: ReviewStateTag.NEUTRAL_VARIANT };
        }
        const tag = ReviewStateTag.forStep(row.stepState);
        return { label: tag.label, variant: tag.variant, icon: tag.icon };
    }
}
