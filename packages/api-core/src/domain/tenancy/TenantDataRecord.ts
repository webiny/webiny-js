import type { TenantDataKind } from "./TenantDataKind.js";

interface SingleOptions {
    /* Without it, the cursor is the key. */
    key?: string;
    skipped?: boolean;
    expiresAt?: string | null;
}

interface CreateParams<TData> {
    key: string;
    cursor: string;
    type: string;
    skipped: boolean;
    expiresAt: string | null;
    data: TData;
}

/* One record of a page. It has no methods, because the pipeline engine clones it as plain JSON. */
export class TenantDataRecord<TData = unknown> {
    private constructor(
        /* Which record of its kind it is. The same on every storage. */
        public readonly key: string,
        /* Its place in the reader's order. Unique within its kind. */
        public readonly cursor: string,
        /* What it's counted under: the model of an entry, or the kind itself. */
        public readonly type: string,
        /* Read, but not copied. It's counted apart. */
        public readonly skipped: boolean,
        /* When all of it has expired, or `null` when it never does. */
        public readonly expiresAt: string | null,
        /* The size of `data` as JSON. */
        public readonly bytes: number,
        public readonly data: TData
    ) {}

    static create<TData>(params: CreateParams<TData>): TenantDataRecord<TData> {
        const { key, cursor, type, skipped, expiresAt, data } = params;
        const bytes = Buffer.byteLength(JSON.stringify(data));
        return new TenantDataRecord(key, cursor, type, skipped, expiresAt, bytes, data);
    }

    /* A record of a kind that has only one type. */
    static single<TData>(
        kind: TenantDataKind,
        cursor: string,
        data: TData,
        { key = cursor, skipped = false, expiresAt = null }: SingleOptions = {}
    ): TenantDataRecord<TData> {
        return TenantDataRecord.create({ key, cursor, type: kind.id, skipped, expiresAt, data });
    }
}
