import type { TenantDataRecord } from "./TenantDataRecord.js";

export interface TenantDataPageSize {
    /* Records per page. */
    limit: number;
    /* A page ends early once its records are this large. It can be larger by the last ones read. */
    maxBytes: number;
}

export interface TenantDataPageParams extends TenantDataPageSize {
    /* The last record of the page before, or `null` for the first page. */
    after: string | null;
    /* Records that have expired by then are skipped. */
    now: Date;
}

/* Everything in one page. */
export const WHOLE_KIND: TenantDataPageSize = { limit: Infinity, maxBytes: Infinity };

export class TenantDataPage<TData = unknown> {
    private constructor(
        public readonly records: TenantDataRecord<TData>[],
        /* Where the next page starts, or `null` after the last one. */
        public readonly next: string | null
    ) {}

    static empty<TData>(): TenantDataPage<TData> {
        return new TenantDataPage<TData>([], null);
    }

    /* A page of a list that its storage can only read whole, so only `limit` counts. */
    static ofList<TData>(
        list: TenantDataRecord<TData>[],
        { after, limit }: Pick<TenantDataPageParams, "after" | "limit">
    ): TenantDataPage<TData> {
        const rest = list
            .filter(record => after === null || record.cursor > after)
            .sort((a, b) => (a.cursor < b.cursor ? -1 : 1));
        const records = rest.slice(0, limit);
        const last = records[records.length - 1];
        return new TenantDataPage(records, rest.length > limit ? last.cursor : null);
    }

    /* This page with the records read after it. `next` is where the page after them starts. */
    withMore(records: TenantDataRecord<TData>[], next: string | null): TenantDataPage<TData> {
        return new TenantDataPage([...this.records, ...records], next);
    }

    /* A page without records is never full, so every page gets at least one read. */
    isFull(maxBytes: number): boolean {
        const bytes = this.records.reduce((total, record) => total + record.bytes, 0);
        return this.records.length > 0 && bytes >= maxBytes;
    }
}
