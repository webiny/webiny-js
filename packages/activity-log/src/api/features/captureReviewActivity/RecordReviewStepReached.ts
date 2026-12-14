import { ReviewStepReachedEventHandler } from "@webiny/api-workflows/features/review/ReviewStepReacher/events.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/**
 * A step became current, after the request or the previous step's approval. It shares that save's
 * correlation id, so the timeline can show it with the act that caused it.
 */
class RecordReviewStepReachedImpl implements ReviewStepReachedEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewStepReachedEventHandler.Event): Promise<void> {
        await this.recorder.record({
            review: event.payload.review,
            actor: event.payload.fact.actor,
            action: "review.step.reached",
            stepId: event.payload.fact.change.stepId
        });
    }
}

export const RecordReviewStepReached = ReviewStepReachedEventHandler.createImplementation({
    implementation: RecordReviewStepReachedImpl,
    dependencies: [ReviewActivityRecorder]
});
