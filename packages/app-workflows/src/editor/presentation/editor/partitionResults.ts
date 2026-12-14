import type { Result } from "@webiny/feature/admin";

export interface SettledValues<T> {
    values: T[];
    // At least one request failed.
    failed: boolean;
}

// The values of the successful `Result`s and whether any request failed.
export const partitionResults = <T>(results: Result<T, unknown>[]): SettledValues<T> => {
    const values: T[] = [];
    let failed = false;
    for (const result of results) {
        if (result.isOk()) {
            values.push(result.value);
        } else {
            failed = true;
        }
    }
    return { values, failed };
};
