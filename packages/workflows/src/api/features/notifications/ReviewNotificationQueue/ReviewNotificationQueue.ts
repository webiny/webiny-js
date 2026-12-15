import { ReviewNotificationTaskTrigger } from "../ReviewNotificationTaskTrigger/index.js";
import { ReviewNotificationQueue as Abstraction } from "./abstractions.js";

// Registered per request (`inContainerScope`): the open batch belongs to the request.
class ReviewNotificationQueueImpl implements Abstraction.Interface {
    private depth = 0;
    private pending: Abstraction.Item[] = [];

    public constructor(private trigger: ReviewNotificationTaskTrigger.Interface) {}

    public async enqueue(item: Abstraction.Item): Promise<void> {
        if (this.depth > 0) {
            this.pending.push(item);
            return;
        }
        await this.trigger.trigger({ items: [item] });
    }

    public async batch<T>(work: () => Promise<T>): Promise<T> {
        this.depth++;
        try {
            return await work();
        } finally {
            this.depth--;
            if (this.depth === 0) {
                const items = this.pending;
                this.pending = [];
                await this.trigger.trigger({ items });
            }
        }
    }
}

export const ReviewNotificationQueue = Abstraction.createImplementation({
    implementation: ReviewNotificationQueueImpl,
    dependencies: [ReviewNotificationTaskTrigger]
});
