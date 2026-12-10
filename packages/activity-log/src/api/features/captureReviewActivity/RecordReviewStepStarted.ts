import { ReviewStepStartedEventHandler } from "@webiny/api-workflows/features/review/StartReviewStep/index.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/** A reviewer started a step taken from the pool. */
class RecordReviewStepStartedImpl implements ReviewStepStartedEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewStepStartedEventHandler.Event): Promise<void> {
        await this.recorder.record({
            review: event.payload.review,
            actor: event.payload.fact.actor,
            action: "review.step.started",
            stepId: event.payload.fact.change.stepId
        });
    }
}

export const RecordReviewStepStarted = ReviewStepStartedEventHandler.createImplementation({
    implementation: RecordReviewStepStartedImpl,
    dependencies: [ReviewActivityRecorder]
});
