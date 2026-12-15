import { ReviewCacheWriter } from "./abstractions.js";
import type { ReviewChangedEvent } from "~/admin/review/events/ReviewChangedEvent.js";
import { ReviewChangedHandler } from "~/admin/review/events/ReviewChangedHandler.js";
import { SystemWorkflow } from "~/shared/review/SystemWorkflow.js";

/*
 * The one handler that keeps an app's content list cache in step with the review (R213). Each app
 * registers its writer under `ReviewCacheWriter`; the writer that handles the namespace writes.
 */
class ReviewCacheSyncHandlerImpl implements ReviewChangedHandler.Interface {
    constructor(private writers: ReviewCacheWriter.Interface[]) {}

    async handle(event: ReviewChangedEvent): Promise<void> {
        const { namespace, targetId, targetRevisionId, review } = event.payload;
        const writer = this.writers.find(item => item.canHandle(namespace));
        if (!writer) {
            return;
        }
        const workflow = SystemWorkflow.fromReview(review);
        writer.write({ namespace, targetId, targetRevisionId }, workflow);
    }
}

export const ReviewCacheSyncHandler = ReviewChangedHandler.createImplementation({
    implementation: ReviewCacheSyncHandlerImpl,
    dependencies: [[ReviewCacheWriter, { multiple: true }]]
});
