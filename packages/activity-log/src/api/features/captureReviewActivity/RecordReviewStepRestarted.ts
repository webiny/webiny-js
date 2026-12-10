import { ReviewStepRestartedEventHandler } from "@webiny/api-workflows/features/review/RestartReviewStep/index.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/** A failed step was restarted. */
class RecordReviewStepRestartedImpl implements ReviewStepRestartedEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewStepRestartedEventHandler.Event): Promise<void> {
        await this.recorder.record({
            review: event.payload.review,
            actor: event.payload.fact.actor,
            action: "review.step.restarted",
            stepId: event.payload.fact.change.stepId
        });
    }
}

export const RecordReviewStepRestarted = ReviewStepRestartedEventHandler.createImplementation({
    implementation: RecordReviewStepRestartedImpl,
    dependencies: [ReviewActivityRecorder]
});
