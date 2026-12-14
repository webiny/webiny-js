import { ReviewState } from "./ReviewState.js";
import type { ReviewStateValue } from "./ReviewState.js";
import { StepState } from "./StepState.js";
import type { StepStateValue } from "./StepState.js";
import type { Review } from "./types.js";
import type { SystemWorkflowValue } from "./types.js";

export class SystemWorkflow {
    private constructor() {}

    /*
     * The `meta.system.workflow` value of a target revision, mirror of `Review.getSystemWorkflow()` in
     * api-workflows: `null` for no review or a cancelled one (D75); the current step is the first step
     * that is not approved (`findCurrentStep`), else the last step; the review state follows that step.
     */
    static fromReview(review: Review | null): SystemWorkflowValue | null {
        if (!review || review.state === ReviewState.Cancelled) {
            return null;
        }
        const current =
            review.steps.find(step => step.state !== StepState.Approved) ?? review.steps.at(-1);
        if (!current) {
            return null;
        }
        return {
            workflowId: review.workflowId,
            reviewState: SystemWorkflow.deriveReviewState(current.state),
            stepId: current.id,
            stepName: current.title,
            stepState: current.state
        };
    }

    // `null` equals only `null`; `undefined` (not selected in the cache) never equals.
    static equals(
        a: SystemWorkflowValue | null | undefined,
        b: SystemWorkflowValue | null
    ): boolean {
        if (a === undefined) {
            return false;
        }
        if (a === null || b === null) {
            return a === b;
        }
        return (
            a.workflowId === b.workflowId &&
            a.reviewState === b.reviewState &&
            a.stepId === b.stepId &&
            a.stepName === b.stepName &&
            a.stepState === b.stepState
        );
    }

    private static deriveReviewState(stepState: StepStateValue): ReviewStateValue {
        if (stepState === StepState.Rejected) {
            return ReviewState.Rejected;
        }
        if (stepState === StepState.Approved) {
            return ReviewState.Approved;
        }
        if (stepState === StepState.Overridden) {
            return ReviewState.Overridden;
        }
        return ReviewState.InProgress;
    }
}
