export interface CompressedData {
    compression: string;
    value: string;
    /* A list of long texts, compressed as one JSON string. */
    isArray?: boolean;
}

interface Compressor {
    compress<T>(value: T): Promise<unknown>;
}

interface Decompressor {
    decompress<T>(value: unknown): Promise<T>;
}

/*
 * What a storage that compresses values (DynamoDB, to stay under its item size limit) keeps for a
 * long text, a rich text or a JSON value.
 */
export class CompressedValue {
    private static readonly KEYS = ["compression", "value", "isArray"];

    private constructor(private readonly data: CompressedData) {}

    static async fromText(
        text: string | string[],
        compressor: Compressor
    ): Promise<CompressedValue> {
        const isArray = Array.isArray(text);
        const compressed = await compressor.compress(isArray ? JSON.stringify(text) : text);
        const data = compressed as CompressedData;
        return new CompressedValue(isArray ? { ...data, isArray } : data);
    }

    /* `null` when it's any other value. */
    static parse(value: object): CompressedValue | null {
        const { compression, value: compressed, isArray } = value as Partial<CompressedData>;
        const hasOnlyKnownKeys = Object.keys(value).every(key =>
            CompressedValue.KEYS.includes(key)
        );
        if (typeof compression !== "string" || typeof compressed !== "string") {
            return null;
        }
        if (isArray !== undefined && typeof isArray !== "boolean") {
            return null;
        }
        return hasOnlyKnownKeys ? new CompressedValue(value as CompressedData) : null;
    }

    /*
     * `null` when it can't be read. A JSON value with a `compression` key of its own is stored as it
     * is, so it can look like a compressed one without being one.
     */
    async decompress(decompressor: Decompressor): Promise<unknown> {
        const { isArray, ...data } = this.data;
        const value = await decompressor.decompress<unknown>(data);
        // The same object is the answer for a compression that isn't known.
        if (value === data) {
            return null;
        }
        if (!isArray || typeof value !== "string") {
            return value;
        }
        try {
            return JSON.parse(value);
        } catch {
            return null;
        }
    }

    toStored(): CompressedData {
        return this.data;
    }
}
