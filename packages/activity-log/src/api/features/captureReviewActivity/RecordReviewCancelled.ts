import { ReviewCancelledEventHandler } from "@webiny/api-workflows/features/review/CancelReview/index.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/**
 * The review was cancelled. About the whole review, so it names no step. The fact's reason is not
 * stored.
 */
class RecordReviewCancelledImpl implements ReviewCancelledEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewCancelledEventHandler.Event): Promise<void> {
        await this.recorder.record({
            review: event.payload.review,
            actor: event.payload.fact.actor,
            action: "review.cancelled"
        });
    }
}

export const RecordReviewCancelled = ReviewCancelledEventHandler.createImplementation({
    implementation: RecordReviewCancelledImpl,
    dependencies: [ReviewActivityRecorder]
});
