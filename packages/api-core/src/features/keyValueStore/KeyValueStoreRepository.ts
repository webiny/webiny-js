import { createImplementation } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { KeyValueStorageOperations } from "./abstractions.js";
import { KeyValueStoreRepository as RepositoryAbstraction } from "./abstractions.js";
import type { IKeyValueListParams } from "./abstractions.js";
import type { IKeyValueListResult } from "./abstractions.js";
import type { IKeyValueRecord } from "./abstractions.js";
import type { IKeyValueStoreSetOptions } from "./abstractions.js";
import type { IKeyValueStoreGetOptions } from "./abstractions.js";
import type { IKeyValueDeleteOptions } from "./abstractions.js";
import { KeyNotFoundError } from "./errors.js";
import { KeyValueStorageError } from "./errors.js";
import { KeyValueInvalidCursorError } from "./errors.js";
import { KeyValueInvalidCollectionError } from "./errors.js";
import { KeyValueKeyTooLongError } from "./errors.js";
import { KeyValueConditionFailedError } from "./errors.js";
import { KeyValueInvalidConditionError } from "./errors.js";

const DEFAULT_LIST_LIMIT = 100;
const MAX_LIST_LIMIT = 1000;

const resolveLimit = (limit: number | undefined): number => {
    if (!limit || !Number.isFinite(limit)) {
        return DEFAULT_LIST_LIMIT;
    }
    const whole = Math.floor(limit);
    const atLeastOne = Math.max(whole, 1);
    return Math.min(atLeastOne, MAX_LIST_LIMIT);
};

interface ICursor {
    collection: string;
    reverse: boolean;
    after: string;
}

/*
 * The cursor carries the key the previous page stopped at, with the collection and direction it was
 * read in, so it cannot quietly continue a different listing. Encoded so callers treat it as opaque
 * and do not build one by hand, which leaves room to change what it carries.
 */
const encodeCursor = (cursor: ICursor): string => {
    const json = JSON.stringify(cursor);
    return Buffer.from(json).toString("base64url");
};

const decodeCursor = (cursor: string): ICursor | undefined => {
    try {
        const json = Buffer.from(cursor, "base64url").toString("utf8");
        const parsed = JSON.parse(json);
        if (
            typeof parsed?.collection !== "string" ||
            typeof parsed.reverse !== "boolean" ||
            typeof parsed.after !== "string"
        ) {
            return undefined;
        }
        return parsed;
    } catch {
        return undefined;
    }
};

const isComparable = (value: unknown): boolean => {
    const type = typeof value;
    return type === "string" || type === "number" || type === "boolean";
};

/*
 * The types already allow one of `exists` or `equals`, of the right kind. This holds callers the
 * types do not reach, such as plain JavaScript, to the same: a condition the stores would read
 * differently, or not at all, must not become an unconditional write.
 */
const isValidCondition = (condition: unknown, allowNotExists: boolean): boolean => {
    if (typeof condition !== "object" || condition === null) {
        return false;
    }
    const { exists, equals } = condition as { exists?: unknown; equals?: unknown };
    if (exists !== undefined && equals !== undefined) {
        return false;
    }
    if (exists !== undefined) {
        return exists === true || (exists === false && allowNotExists);
    }
    return isComparable(equals);
};

/*
 * Both limits come from DynamoDB, where a collection member's key goes into a GSI sort key (1024
 * bytes at most) and the collection name into a GSI partition key (2048 bytes, shared with the
 * scope). Checked here rather than in the DynamoDB layer so every store rejects the same writes.
 */
const MAX_COLLECTION_BYTES = 1000;
const MAX_COLLECTION_KEY_BYTES = 1000;

const isValidCollection = (collection: unknown): collection is string => {
    return (
        typeof collection === "string" &&
        collection.length > 0 &&
        Buffer.byteLength(collection, "utf8") <= MAX_COLLECTION_BYTES
    );
};

/**
 * KeyValueStoreRepository implementation.
 *
 * This repository passes key and scope separately to storage operations.
 * The storage layer is responsible for handling scope-based partitioning.
 */
class KeyValueStoreRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private storageOperations: KeyValueStorageOperations.Interface) {}

    async get<T = unknown>(
        key: string,
        scope: string,
        options?: IKeyValueStoreGetOptions
    ): Promise<Result<T, RepositoryAbstraction.Error>> {
        try {
            const record = await this.storageOperations.get(key, scope, options);

            if (!record) {
                return Result.fail(new KeyNotFoundError(key));
            }

            return Result.ok(record.value as T);
        } catch (error) {
            return Result.fail(new KeyValueStorageError(error as Error));
        }
    }

    async set(
        key: string,
        value: any,
        scope: string,
        options?: IKeyValueStoreSetOptions
    ): Promise<Result<void, RepositoryAbstraction.Error>> {
        if (options?.condition !== undefined && !isValidCondition(options.condition, true)) {
            return Result.fail(new KeyValueInvalidConditionError());
        }
        if (options?.collection !== undefined) {
            if (!isValidCollection(options.collection)) {
                return Result.fail(new KeyValueInvalidCollectionError(MAX_COLLECTION_BYTES));
            }
            if (Buffer.byteLength(key, "utf8") > MAX_COLLECTION_KEY_BYTES) {
                return Result.fail(new KeyValueKeyTooLongError(key, MAX_COLLECTION_KEY_BYTES));
            }
        }

        try {
            const written = await this.storageOperations.set(key, value, scope, options);
            if (!written) {
                return Result.fail(new KeyValueConditionFailedError(key));
            }
            return Result.ok();
        } catch (error) {
            return Result.fail(new KeyValueStorageError(error as Error));
        }
    }

    async delete(
        key: string,
        scope: string,
        options?: IKeyValueDeleteOptions
    ): Promise<Result<void, RepositoryAbstraction.Error>> {
        if (options?.condition !== undefined && !isValidCondition(options.condition, false)) {
            return Result.fail(new KeyValueInvalidConditionError());
        }
        try {
            const deleted = await this.storageOperations.delete(key, scope, options);
            if (!deleted) {
                return Result.fail(new KeyValueConditionFailedError(key));
            }
            return Result.ok();
        } catch (error) {
            return Result.fail(new KeyValueStorageError(error as Error));
        }
    }

    async list<T = unknown>(
        scope: string,
        params: IKeyValueListParams
    ): Promise<Result<IKeyValueListResult<T>, RepositoryAbstraction.Error>> {
        const { collection, cursor } = params;
        if (!isValidCollection(collection)) {
            return Result.fail(new KeyValueInvalidCollectionError(MAX_COLLECTION_BYTES));
        }

        let reverse = params.reverse ?? false;
        let after: string | undefined;
        if (cursor) {
            const decoded = decodeCursor(cursor);
            if (!decoded || decoded.collection !== collection) {
                return Result.fail(new KeyValueInvalidCursorError(cursor));
            }
            reverse = decoded.reverse;
            after = decoded.after;
        }

        const limit = resolveLimit(params.limit);

        try {
            const { items, lastKey } = await this.storageOperations.list({
                collection,
                scope,
                limit,
                reverse,
                after
            });

            let nextCursor: string | null = null;
            if (lastKey !== null) {
                nextCursor = encodeCursor({ collection, reverse, after: lastKey });
            }

            return Result.ok({
                items: items as IKeyValueRecord<T>[],
                cursor: nextCursor
            });
        } catch (error) {
            return Result.fail(new KeyValueStorageError(error as Error));
        }
    }
}

export const KeyValueStoreRepository = createImplementation({
    abstraction: RepositoryAbstraction,
    implementation: KeyValueStoreRepositoryImpl,
    dependencies: [KeyValueStorageOperations]
});
