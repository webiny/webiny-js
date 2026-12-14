import { ReviewStepReassignedEventHandler } from "@webiny/api-workflows/features/review/ReassignReviewStep/index.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/** A step was reassigned to another reviewer. */
class RecordReviewStepReassignedImpl implements ReviewStepReassignedEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewStepReassignedEventHandler.Event): Promise<void> {
        await this.recorder.record({
            review: event.payload.review,
            actor: event.payload.fact.actor,
            action: "review.step.reassigned",
            stepId: event.payload.fact.change.stepId
        });
    }
}

export const RecordReviewStepReassigned = ReviewStepReassignedEventHandler.createImplementation({
    implementation: RecordReviewStepReassignedImpl,
    dependencies: [ReviewActivityRecorder]
});
