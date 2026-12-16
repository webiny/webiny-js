/** Runs on one item; must not throw (a throw rejects the whole run). */
export type ConcurrentItemTask<T> = (item: T) => Promise<void>;

/**
 * Runs `task` on every item, at most `limit` at a time, in no particular order: a fixed number of
 * workers each takes the next item.
 *
 * An accepted exception to "no storage I/O in loops", only for independent writes that have no
 * batch API and stay few, for example the assignment records of one save (the CMS has no
 * create-multiple) or one inbox notification per recipient of a step (the inbox has no
 * create-multiple). Anything with a batch API, or that can grow with stored data, must batch
 * instead.
 */
export const forEachWithConcurrency = async <T>(
    items: T[],
    limit: number,
    task: ConcurrentItemTask<T>
): Promise<void> => {
    if (!Number.isInteger(limit) || limit < 1) {
        throw new Error(
            `forEachWithConcurrency needs a positive whole number as limit, got ${limit}.`
        );
    }
    let next = 0;
    const worker = async (): Promise<void> => {
        while (next < items.length) {
            const item = items[next];
            next++;
            // oxlint-disable-next-line no-await-in-loop -- each worker runs its items one by one; the workers run in parallel.
            await task(item);
        }
    };
    const workerCount = Math.min(limit, items.length);
    const workers: Promise<void>[] = [];
    for (let index = 0; index < workerCount; index++) {
        workers.push(worker());
    }
    await Promise.all(workers);
};
