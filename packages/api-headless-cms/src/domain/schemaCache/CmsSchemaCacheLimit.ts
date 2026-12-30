/** How many models the GraphQL schemas kept in memory may have in total. */
export class CmsSchemaCacheLimit {
    static readonly BUILD_PARAM = "CmsSchemaCacheMaxModels";
    // About 200 MB of schemas.
    static readonly DEFAULT_MAX_MODELS = 1000;

    private constructor(private readonly maxModels: number) {}

    /** Anything but a whole number, or a whole number as text, gives the default. */
    static from(value: unknown): CmsSchemaCacheLimit {
        const text = String(value ?? "").trim();
        if (!/^-?\d+$/.test(text)) {
            return new CmsSchemaCacheLimit(CmsSchemaCacheLimit.DEFAULT_MAX_MODELS);
        }
        const maxModels = Number(text);
        // A negative number means no limit, as in `TenantScopeCacheSize`.
        return new CmsSchemaCacheLimit(maxModels < 0 ? Infinity : maxModels);
    }

    allows(totalModels: number): boolean {
        return totalModels <= this.maxModels;
    }
}
