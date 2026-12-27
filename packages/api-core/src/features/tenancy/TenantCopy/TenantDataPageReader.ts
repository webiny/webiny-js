import { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import type { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";

/* Few, because nothing is known about their size before they're read. */
const READ_AT_ONCE = 5;

interface ReadRecords<TData> {
    /* Leaves out the records that are gone. */
    (cursors: string[]): Promise<TenantDataRecord<TData>[]>;
}

interface ReadParams {
    /* The places of the page's records, if they all fit. */
    cursors: string[];
    /* Nothing comes after them. */
    isLastPage: boolean;
    maxBytes: number;
}

/* Reads a page of records that can be large: a few at a time, until the page is full. */
export class TenantDataPageReader<TData> {
    public constructor(private readonly readRecords: ReadRecords<TData>) {}

    public async read({
        cursors,
        isLastPage,
        maxBytes
    }: ReadParams): Promise<TenantDataPage<TData>> {
        let page = TenantDataPage.empty<TData>();
        for (let start = 0; start < cursors.length; start += READ_AT_ONCE) {
            if (page.isFull(maxBytes)) {
                break;
            }
            const batch = cursors.slice(start, start + READ_AT_ONCE);
            const isLastBatch = start + batch.length === cursors.length;
            // The last place that was read, not the last record: that one can be gone.
            const next = isLastPage && isLastBatch ? null : batch[batch.length - 1];
            page = page.withMore(await this.readRecords(batch), next);
        }
        return page;
    }
}
