import { AsyncLocalStorage } from "async_hooks";
import { StepRunScope as Abstraction } from "./abstractions.js";

class StepRunScopeImpl implements Abstraction.Interface {
    /** Scopes the flag to the callback's async call chain, so concurrent work never sees it. */
    private readonly storage = new AsyncLocalStorage<boolean>();

    public async run<T>(fn: () => Promise<T>): Promise<T> {
        return this.storage.run(true, fn);
    }

    public isActive(): boolean {
        return this.storage.getStore() === true;
    }
}

export const StepRunScope = Abstraction.createImplementation({
    implementation: StepRunScopeImpl,
    dependencies: []
});
