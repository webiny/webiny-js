import { ReviewActivity as Abstraction } from "./abstractions.js";
import type { ReviewActivityListener } from "./abstractions.js";
import type { ReviewActivitySignal } from "./abstractions.js";

interface ReviewActivitySubscription {
    namespaces: string[] | null;
    listener: ReviewActivityListener;
}

class ReviewActivityImpl implements Abstraction.Interface {
    private subscriptions = new Set<ReviewActivitySubscription>();

    subscribe(namespaces: string[], listener: ReviewActivityListener): () => void {
        const subscription: ReviewActivitySubscription = {
            namespaces: [...namespaces],
            listener
        };
        this.subscriptions.add(subscription);
        return () => {
            this.subscriptions.delete(subscription);
        };
    }

    subscribeAll(listener: ReviewActivityListener): () => void {
        const subscription: ReviewActivitySubscription = { namespaces: null, listener };
        this.subscriptions.add(subscription);
        return () => {
            this.subscriptions.delete(subscription);
        };
    }

    notify(signal: ReviewActivitySignal): void {
        for (const subscription of [...this.subscriptions]) {
            const { namespaces } = subscription;
            if (namespaces !== null && !namespaces.includes(signal.namespace)) {
                continue;
            }
            try {
                subscription.listener(signal);
            } catch (error) {
                console.error("[ReviewActivity] A listener failed.", error);
            }
        }
    }
}

export const ReviewActivity = Abstraction.createImplementation({
    implementation: ReviewActivityImpl,
    dependencies: []
});
