import { ReviewApprovedEventHandler } from "@webiny/api-workflows/features/review/ApproveReviewStep/index.js";
import { ReviewActivityRecorder } from "./abstractions.js";

/** The last step was approved, so the review is approved and the revision can be published. */
class RecordReviewApprovedImpl implements ReviewApprovedEventHandler.Interface {
    constructor(private readonly recorder: ReviewActivityRecorder.Interface) {}

    async handle(event: ReviewApprovedEventHandler.Event): Promise<void> {
        await this.recorder.record({
            review: event.payload.review,
            actor: event.payload.fact.actor,
            action: "review.approved"
        });
    }
}

export const RecordReviewApproved = ReviewApprovedEventHandler.createImplementation({
    implementation: RecordReviewApprovedImpl,
    dependencies: [ReviewActivityRecorder]
});
