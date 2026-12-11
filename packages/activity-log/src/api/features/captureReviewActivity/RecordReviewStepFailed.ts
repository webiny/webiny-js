import { ReviewStepFailedEventHandler } from "@webiny/api-workflows/features/review/shared/events.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/**
 * An automation step failed. The review stays in progress and the step can be restarted. The
 * fact's reason is not stored.
 */
class RecordReviewStepFailedImpl implements ReviewStepFailedEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewStepFailedEventHandler.Event): Promise<void> {
        await this.recorder.record({
            review: event.payload.review,
            actor: event.payload.fact.actor,
            action: "review.step.failed",
            stepId: event.payload.fact.change.stepId
        });
    }
}

export const RecordReviewStepFailed = ReviewStepFailedEventHandler.createImplementation({
    implementation: RecordReviewStepFailedImpl,
    dependencies: [ReviewActivityRecorder]
});
