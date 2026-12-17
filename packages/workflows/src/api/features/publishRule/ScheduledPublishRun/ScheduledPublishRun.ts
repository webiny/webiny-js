import { AsyncLocalStorage } from "async_hooks";
import { ScheduledPublishRun as Abstraction } from "./abstractions.js";

class ScheduledPublishRunImpl implements Abstraction.Interface {
    private readonly storage = new AsyncLocalStorage<boolean>();

    public async run<T>(fn: () => Promise<T>): Promise<T> {
        return this.storage.run(true, fn);
    }

    public isActive(): boolean {
        return this.storage.getStore() === true;
    }
}

export const ScheduledPublishRun = Abstraction.createImplementation({
    implementation: ScheduledPublishRunImpl,
    dependencies: []
});
