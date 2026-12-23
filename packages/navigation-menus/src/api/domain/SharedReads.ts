// The reads the menus of one build share. A new instance per build, so a later one reads fresh data.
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
