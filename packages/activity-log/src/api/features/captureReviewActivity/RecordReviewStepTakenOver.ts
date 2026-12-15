import { ReviewStepTakenOverEventHandler } from "@webiny/api-workflows/features/review/TakeOverReviewStep/index.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/** A reviewer took a step over from its owner. */
class RecordReviewStepTakenOverImpl implements ReviewStepTakenOverEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewStepTakenOverEventHandler.Event): Promise<void> {
        await this.recorder.record({
            review: event.payload.review,
            actor: event.payload.fact.actor,
            action: "review.step.takenOver",
            stepId: event.payload.fact.change.stepId
        });
    }
}

export const RecordReviewStepTakenOver = ReviewStepTakenOverEventHandler.createImplementation({
    implementation: RecordReviewStepTakenOverImpl,
    dependencies: [ReviewActivityRecorder]
});
