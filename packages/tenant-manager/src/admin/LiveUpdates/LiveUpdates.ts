import { LiveUpdates as Abstraction } from "./abstractions.js";

class LiveUpdatesImpl implements Abstraction.Interface {
    private connected = false;
    private readonly subscribers = new Set<Abstraction.Subscriber>();

    isConnected(): boolean {
        return this.connected;
    }

    subscribe(subscriber: Abstraction.Subscriber): () => void {
        this.subscribers.add(subscriber);
        return () => {
            this.subscribers.delete(subscriber);
        };
    }

    setConnected(isConnected: boolean): void {
        const wasConnected = this.connected;
        this.connected = isConnected;
        if (isConnected && !wasConnected) {
            this.subscribers.forEach(subscriber => subscriber.onConnected());
        }
    }

    receive(action: string): void {
        this.subscribers.forEach(subscriber => subscriber.onMessage(action));
    }
}

export const LiveUpdates = Abstraction.createImplementation({
    implementation: LiveUpdatesImpl,
    dependencies: []
});
