interface FromParams {
    batchSize?: number;
    maxBatchBytes?: number;
}

/* How much of a tenant's data is read, and then written, at once. */
export class TenantDataPageSize {
    /*
     * An entry is one record with all its revisions, so the count alone doesn't limit a batch. A page
     * and a batch are in memory a few times over, in a process that can have as little as 1 GB.
     */
    private static readonly LIMIT = 50;
    private static readonly MAX_BYTES = 10 * 1024 * 1024;
    /* All of it is in memory in the end, so only the count of a page matters. */
    private static readonly LIMIT_OF_WHOLE_KIND = 1000;

    private constructor(
        /* Records per page. */
        public readonly limit: number,
        /* A page ends early once its records are this large. It can be larger by the last ones read. */
        public readonly maxBytes: number
    ) {}

    static from({ batchSize, maxBatchBytes }: FromParams): TenantDataPageSize {
        return new TenantDataPageSize(
            batchSize ?? TenantDataPageSize.LIMIT,
            maxBatchBytes ?? TenantDataPageSize.MAX_BYTES
        );
    }

    /* For a kind whose records are all read before any is written. */
    static ofWholeKind(): TenantDataPageSize {
        return new TenantDataPageSize(TenantDataPageSize.LIMIT_OF_WHOLE_KIND, Infinity);
    }
}
