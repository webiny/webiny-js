import { ReviewOverriddenEventHandler } from "@webiny/api-workflows/features/review/OverrideReview/index.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/** The revision was published without the review's approval. */
class RecordReviewOverriddenImpl implements ReviewOverriddenEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewOverriddenEventHandler.Event): Promise<void> {
        await this.recorder.record({
            review: event.payload.review,
            actor: event.payload.fact.actor,
            action: "review.overridden"
        });
    }
}

export const RecordReviewOverridden = ReviewOverriddenEventHandler.createImplementation({
    implementation: RecordReviewOverriddenImpl,
    dependencies: [ReviewActivityRecorder]
});
