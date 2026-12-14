import { ReviewRequestedEventHandler } from "@webiny/api-workflows/features/review/RequestReview/index.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/** The review was requested: the revision is submitted for review. */
class RecordReviewRequestedImpl implements ReviewRequestedEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewRequestedEventHandler.Event): Promise<void> {
        await this.recorder.record({
            review: event.payload.review,
            actor: event.payload.fact.actor,
            action: "review.requested"
        });
    }
}

export const RecordReviewRequested = ReviewRequestedEventHandler.createImplementation({
    implementation: RecordReviewRequestedImpl,
    dependencies: [ReviewActivityRecorder]
});
