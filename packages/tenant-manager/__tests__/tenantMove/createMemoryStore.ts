import { Result } from "@webiny/feature/api";
import type { GlobalKeyValueStore } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyNotFoundError } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyValueConditionFailedError } from "@webiny/api-core/features/keyValueStore/index.js";
import { KeyValueStorageError } from "@webiny/api-core/features/keyValueStore/index.js";

/* Root's key-value store, as far as the moves use it. Values are kept as JSON, as in a database. */
export const createMemoryStore = () => {
    const records = new Map<string, unknown>();
    const collections = new Map<string, string | undefined>();
    /* Fails the calls that change a key with this in it. */
    const broken = { writesTo: "" };
    /* How many of the next writes fail, and how many are done twice because their answer got lost. */
    const next = { failures: 0, repeats: 0 };
    const isBroken = (key: string) => broken.writesTo !== "" && key.includes(broken.writesTo);
    const down = () => Result.fail(new KeyValueStorageError(new Error("The store is down.")));
    const copyOf = (value: unknown) => JSON.parse(JSON.stringify(value));

    const used: GlobalKeyValueStore.Interface = {
        get: async (key: string) => {
            return records.has(key)
                ? Result.ok(copyOf(records.get(key)))
                : Result.fail(new KeyNotFoundError(key));
        },
        set: async (key, value, options = {}) => {
            const { condition, collection } = options;
            if (isBroken(key) || next.failures > 0) {
                next.failures = Math.max(0, next.failures - 1);
                return down();
            }
            const holds =
                !condition ||
                (condition.exists === undefined
                    ? records.get(key) === condition.equals
                    : condition.exists === records.has(key));
            if (!holds) {
                return Result.fail(new KeyValueConditionFailedError(key));
            }
            records.set(key, copyOf(value));
            collections.set(key, collection);
            if (next.repeats > 0) {
                next.repeats--;
                return used.set(key, value, options);
            }
            return Result.ok();
        },
        delete: async key => {
            if (isBroken(key)) {
                return down();
            }
            records.delete(key);
            return Result.ok();
        },
        list: async ({ collection, limit = 100, cursor = "" }) => {
            const keys = [...records.keys()]
                .filter(key => collections.get(key) === collection && key > cursor)
                .sort();
            const page = keys.slice(0, limit);
            return Result.ok({
                items: page.map(key => ({ key, value: copyOf(records.get(key)) })),
                cursor: keys.length > limit ? page[page.length - 1] : null
            });
        }
    } as GlobalKeyValueStore.Interface;

    return { store: used, records, broken, next };
};
