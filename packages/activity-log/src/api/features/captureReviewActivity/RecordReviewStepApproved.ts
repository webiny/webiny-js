import { ReviewStepApprovedEventHandler } from "@webiny/api-workflows/features/review/ApproveReviewStep/index.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/**
 * A step was approved. Approving the last step also publishes the review-approved event, recorded
 * by its own handler under the same correlation id.
 */
class RecordReviewStepApprovedImpl implements ReviewStepApprovedEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewStepApprovedEventHandler.Event): Promise<void> {
        await this.recorder.record({
            review: event.payload.review,
            actor: event.payload.fact.actor,
            action: "review.step.approved",
            stepId: event.payload.fact.change.stepId,
            comment: event.payload.fact.comment
        });
    }
}

export const RecordReviewStepApproved = ReviewStepApprovedEventHandler.createImplementation({
    implementation: RecordReviewStepApprovedImpl,
    dependencies: [ReviewActivityRecorder]
});
