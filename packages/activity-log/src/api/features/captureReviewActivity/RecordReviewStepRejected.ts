import { ReviewStepRejectedEventHandler } from "@webiny/api-workflows/features/review/RejectReviewStep/index.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/**
 * A step was rejected, and the review with it.
 *
 * The workflows app has no review-rejected event: rejecting a step ends the review, and this event
 * carries the review in its `rejected` state. That is two facts, so it gets two records, sharing
 * the save's correlation id. The review's state is read rather than assumed, so a future change
 * that lets a rejected review go on records only the step.
 */
class RecordReviewStepRejectedImpl implements ReviewStepRejectedEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewStepRejectedEventHandler.Event): Promise<void> {
        const { review, fact } = event.payload;

        await this.recorder.record({
            review,
            actor: fact.actor,
            action: "review.step.rejected",
            stepId: fact.change.stepId,
            comment: fact.comment
        });

        if (review.state === "rejected") {
            await this.recorder.record({ review, actor: fact.actor, action: "review.rejected" });
        }
    }
}

export const RecordReviewStepRejected = ReviewStepRejectedEventHandler.createImplementation({
    implementation: RecordReviewStepRejectedImpl,
    dependencies: [ReviewActivityRecorder]
});
