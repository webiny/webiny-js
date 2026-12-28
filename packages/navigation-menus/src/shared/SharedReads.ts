// One read per key for the lifetime of the instance. A failed read is not kept.
export class SharedReads {
    private readonly reads = new Map<string, Promise<unknown>>();

    once<T>(key: string, read: () => Promise<T>): Promise<T> {
        const shared = this.reads.get(key) as Promise<T> | undefined;
        if (shared) {
            return shared;
        }
        // Stored before `read` runs; a synchronous throw in it becomes a rejection.
        const promise = Promise.resolve().then(read);
        this.reads.set(key, promise);
        promise.catch(() => {
            if (this.reads.get(key) === promise) {
                this.reads.delete(key);
            }
        });
        return promise;
    }
}
