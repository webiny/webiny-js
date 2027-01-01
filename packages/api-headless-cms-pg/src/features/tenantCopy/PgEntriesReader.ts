import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantDataPageReader } from "@webiny/api-core/features/tenancy/TenantCopy/TenantDataPageReader.js";
import { CMS_ENTRIES } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { EntryKey } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { StoredEntry } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { StoredEntryData } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { PgSchema } from "~/features/schema/abstractions.js";
import { TenantEntries } from "./abstractions.js";

class PgEntriesReaderImpl implements TenantDataReader.Interface<StoredEntryData> {
    public readonly kind = CMS_ENTRIES;

    public constructor(
        private readonly schema: PgSchema.Interface,
        private readonly tenantEntries: TenantEntries.Interface
    ) {}

    public async read({
        after,
        limit,
        maxBytes,
        now
    }: TenantDataReader.Params): Promise<TenantDataReader.Page<StoredEntryData>> {
        await this.schema.ensure();
        const start = after ? EntryKey.parse(after) : null;
        const keys = await this.tenantEntries.listKeys(start, limit);
        const pageReader = new TenantDataPageReader(keys => this.readEntries(keys, now));
        return pageReader.read({
            cursors: keys.map(key => key.toString()),
            isLastPage: keys.length < limit,
            maxBytes
        });
    }

    public async find({
        keys,
        now
    }: TenantDataReader.FindParams): Promise<TenantDataRecord<StoredEntryData>[]> {
        await this.schema.ensure();
        return this.readEntries(keys, now);
    }

    public async count(): Promise<TenantDataReader.CountResult> {
        await this.schema.ensure();
        return { count: await this.tenantEntries.count(), next: null };
    }

    /* With every revision, in the keys' order. */
    private async readEntries(
        keys: string[],
        now: Date
    ): Promise<TenantDataRecord<StoredEntryData>[]> {
        const rows = await this.tenantEntries.readRows(keys.map(EntryKey.parse));
        const entries = new Map<string, StoredEntryData>();
        for (const row of rows) {
            const key = EntryKey.create(row.model_id, row.entry_id).toString();
            const entry = entries.get(key) ?? {
                modelId: row.model_id,
                entryId: row.entry_id,
                revisions: []
            };
            entry.revisions.push({
                isLatest: row.is_latest,
                isPublished: row.is_published,
                data: row.data
            });
            entries.set(key, entry);
        }
        return [...entries.values()].map(entry => StoredEntry.from(entry).toRecord(now));
    }
}

export const PgEntriesReader = TenantDataReader.createImplementation({
    implementation: PgEntriesReaderImpl,
    dependencies: [PgSchema, TenantEntries]
});
