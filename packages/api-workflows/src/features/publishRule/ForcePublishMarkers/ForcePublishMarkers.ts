import { AsyncLocalStorage } from "async_hooks";
import { ForcePublishMarkers as Abstraction } from "./abstractions.js";

const toKey = (marker: Abstraction.Marker): string => {
    return `${marker.namespace}#${marker.revisionId}`;
};

class ForcePublishMarkersImpl implements Abstraction.Interface {
    /** Scopes the markers to the callback's async call chain, so concurrent work never sees them. */
    private readonly storage = new AsyncLocalStorage<Set<string>>();

    public async run<T>(fn: () => Promise<T>): Promise<T> {
        if (this.storage.getStore()) {
            return fn();
        }
        return this.storage.run(new Set<string>(), fn);
    }

    public isOpen(): boolean {
        return this.storage.getStore() !== undefined;
    }

    public mark(marker: Abstraction.Marker): void {
        this.storage.getStore()?.add(toKey(marker));
    }

    public has(marker: Abstraction.Marker): boolean {
        return this.storage.getStore()?.has(toKey(marker)) ?? false;
    }
}

export const ForcePublishMarkers = Abstraction.createImplementation({
    implementation: ForcePublishMarkersImpl,
    dependencies: []
});
