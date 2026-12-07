/**
 * Maps `items` through `fn` with at most `limit` calls in flight at once, and resolves with the
 * results in the order of `items` (not the order the calls finished in). A call starts as soon as
 * an earlier one finishes, so a slow item never holds back a whole group of others.
 *
 * If `fn` rejects, the returned promise rejects with that error and no further items start; calls
 * already in flight are not cancelled. A caller that needs every item to settle catches inside
 * `fn` and returns the failure as a value.
 */
export async function mapWithConcurrency<TItem, TResult>(
    items: readonly TItem[],
    limit: number,
    fn: (item: TItem, index: number) => Promise<TResult>
): Promise<TResult[]> {
    if (!Number.isInteger(limit) || limit < 1) {
        throw new Error(`mapWithConcurrency needs a positive whole number limit, got ${limit}.`);
    }

    const results = new Array<TResult>(items.length);
    let next = 0;
    let failed = false;

    const worker = async (): Promise<void> => {
        while (!failed && next < items.length) {
            const index = next++;
            try {
                results[index] = await fn(items[index], index);
            } catch (error) {
                failed = true;
                throw error;
            }
        }
    };

    const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
    await Promise.all(workers);

    return results;
}
