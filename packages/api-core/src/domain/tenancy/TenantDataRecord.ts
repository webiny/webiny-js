import type { TenantDataKind } from "./TenantDataKind.js";

interface SingleOptions {
    skipped?: boolean;
}

interface CreateParams<TData> {
    cursor: string;
    type: string;
    items: number;
    skipped: boolean;
    data: TData;
}

/* One record of a page. It has no methods, because the pipeline engine clones it as plain JSON. */
export class TenantDataRecord<TData = unknown> {
    private constructor(
        /* Its place in the reader's order. Unique within its kind. */
        public readonly cursor: string,
        /* What it's counted under: the model of an entry, or the kind itself. */
        public readonly type: string,
        /* How many stored items it holds: the revisions of an entry, else 1. */
        public readonly items: number,
        /* Read, but not copied. It's counted apart. */
        public readonly skipped: boolean,
        /* The size of `data` as JSON. */
        public readonly bytes: number,
        public readonly data: TData
    ) {}

    static create<TData>(params: CreateParams<TData>): TenantDataRecord<TData> {
        const { cursor, type, items, skipped, data } = params;
        const bytes = Buffer.byteLength(JSON.stringify(data));
        return new TenantDataRecord(cursor, type, items, skipped, bytes, data);
    }

    /* A record of a kind whose records are one stored item each. */
    static single<TData>(
        kind: TenantDataKind,
        cursor: string,
        data: TData,
        { skipped = false }: SingleOptions = {}
    ): TenantDataRecord<TData> {
        return TenantDataRecord.create({ cursor, type: kind.id, items: 1, skipped, data });
    }
}
