import { CompressionHandler } from "@webiny/utils/exports/api.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantDataPageReader } from "@webiny/api-core/features/tenancy/TenantCopy/TenantDataPageReader.js";
import { CMS_ENTRIES } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { EntryKey } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { StoredEntry } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { StoredEntryData } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { CopiedEntryEntity } from "./abstractions.js";
import { EntryItems } from "~/domain/EntryItems.js";
import type { EntryItem } from "~/domain/EntryItems.js";
import { EntryPartitionKey } from "~/domain/EntryPartitionKey.js";
import { EntrySortKey } from "~/domain/EntrySortKey.js";

/* The index has only the keys of the tenant's items, of every kind, so a page of them is small. */
const TENANT_INDEX = "GSI_TENANT";
const KEYS_PER_QUERY = 500;
const COUNTED_AT_ONCE = 5000;

interface EntryIds {
    ids: string[];
    isLastPage: boolean;
}

/*
 * Reads every entry of the tenant, whatever its model, from the main table: OpenSearch can lack some,
 * and only DynamoDB without OpenSearch has an index by model.
 */
class DdbEntriesReaderImpl implements TenantDataReader.Interface<StoredEntryData> {
    public readonly kind = CMS_ENTRIES;

    public constructor(
        private readonly entity: CopiedEntryEntity.Interface,
        private readonly compression: CompressionHandler.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async read({
        after,
        limit,
        maxBytes,
        now
    }: TenantDataReader.Params): Promise<TenantDataReader.Page<StoredEntryData>> {
        const { ids, isLastPage } = await this.listEntryIds(after, limit);
        const pageReader = new TenantDataPageReader(async ids => {
            const records = await Promise.all(ids.map(id => this.readEntry(id, now)));
            return records.filter(record => record !== null);
        });
        return pageReader.read({ cursors: ids, isLastPage, maxBytes });
    }

    public async find({
        keys,
        now
    }: TenantDataReader.FindParams): Promise<TenantDataRecord<StoredEntryData>[]> {
        const records = await Promise.all(
            keys.map(key => this.readEntry(EntryKey.parse(key).entryId, now))
        );
        // The id alone finds an entry, whatever its model.
        return records.flatMap(record => (record && keys.includes(record.key) ? [record] : []));
    }

    public async count({
        after
    }: TenantDataReader.CountParams): Promise<TenantDataReader.CountResult> {
        const { ids, isLastPage } = await this.listEntryIds(after, COUNTED_AT_ONCE);
        return { count: ids.length, next: isLastPage ? null : ids[ids.length - 1] };
    }

    /* Every entry has exactly one item for its latest revision, so those items list the entries. */
    private async listEntryIds(after: string | null, limit: number): Promise<EntryIds> {
        const tenant = this.scopeTenant.getId();
        const ids: string[] = [];

        let startKey: Record<string, unknown> | undefined;
        if (after !== null) {
            startKey = {
                GSI_TENANT: tenant,
                PK: EntryPartitionKey.from(tenant, after).toString(),
                SK: EntrySortKey.latest().toString()
            };
        }
        do {
            const { items, lastEvaluatedKey } = await this.entity.queryPerPage({
                partitionKey: tenant,
                options: { index: TENANT_INDEX, limit: KEYS_PER_QUERY, startKey }
            });
            for (const { PK, SK } of items) {
                const key = EntryPartitionKey.parse(tenant, PK);
                if (!key || !EntrySortKey.latest().matches(SK)) {
                    continue;
                }
                ids.push(key.entryId);
                if (ids.length === limit) {
                    return { ids, isLastPage: false };
                }
            }
            startKey = lastEvaluatedKey;
        } while (startKey);

        return { ids, isLastPage: true };
    }

    private async readEntry(
        entryId: string,
        now: Date
    ): Promise<TenantDataRecord<StoredEntryData> | null> {
        const items = await this.entity.queryAll({
            partitionKey: EntryPartitionKey.from(this.scopeTenant.getId(), entryId).toString(),
            options: { consistent: true }
        });
        const entryItems = EntryItems.from(entryId, items as unknown as EntryItem[]);
        const entry = await entryItems.toStoredEntry(this.compression);
        return entry && StoredEntry.from(entry).toRecord(now, entryId);
    }
}

export const DdbEntriesReader = TenantDataReader.createImplementation({
    implementation: DdbEntriesReaderImpl,
    dependencies: [CopiedEntryEntity, CompressionHandler, ScopeTenant]
});
