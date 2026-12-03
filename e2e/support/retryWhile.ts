/**
 * Runs `attempt` again, once a second, while `shouldRetry` says its result is worth another try and
 * `timeoutMs` has not passed. Returns the last result.
 *
 * Meant for API calls refused because the search index is behind: on DDB+OS a list shows a change
 * a moment after it is written, so a delete that checks for children through the index can be
 * refused for a few seconds after the children are gone.
 */
export const retryWhile = async <T>(
    attempt: () => Promise<T>,
    shouldRetry: (result: T) => boolean,
    timeoutMs = 15_000
): Promise<T> => {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
        const result = await attempt();
        if (!shouldRetry(result) || Date.now() >= deadline) {
            return result;
        }
        await new Promise(resolve => setTimeout(resolve, 1_000));
    }
};
