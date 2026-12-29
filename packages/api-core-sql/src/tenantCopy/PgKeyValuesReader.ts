import { StoredKeyValue } from "@webiny/api-core/domain/keyValueStore/StoredKeyValue.js";
import type { StoredKeyValueData } from "@webiny/api-core/domain/keyValueStore/StoredKeyValue.js";
import { KEY_VALUES } from "@webiny/api-core/domain/tenancy/coreDataKinds.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantDataPageReader } from "@webiny/api-core/features/tenancy/TenantCopy/TenantDataPageReader.js";
import { CoreTables } from "./abstractions.js";
import { KeyValuesTable } from "~/keyValueStore/KeyValuesTable.js";

class PgKeyValuesReaderImpl implements TenantDataReader.Interface<StoredKeyValueData> {
    public readonly kind = KEY_VALUES;

    /* Kept between pages, because listing them reads the whole table. */
    private keys: string[] | null = null;

    public constructor(
        private readonly tables: CoreTables.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async read({
        after,
        limit,
        maxBytes,
        now
    }: TenantDataReader.Params): Promise<TenantDataReader.Page<StoredKeyValueData>> {
        if (after === null || this.keys === null) {
            const keys = await this.listKeys();
            this.keys = keys.sort();
        }
        const rest = this.keys.filter(key => after === null || key > after);
        const pageReader = new TenantDataPageReader(keys => this.readRecords(keys, now));
        return pageReader.read({
            cursors: rest.slice(0, limit),
            isLastPage: rest.length <= limit,
            maxBytes
        });
    }

    public async find({
        keys,
        now
    }: TenantDataReader.FindParams): Promise<TenantDataRecord<StoredKeyValueData>[]> {
        await this.tables.keyValues.ensure();
        return this.readRecords(keys, now);
    }

    public async count({
        now
    }: TenantDataReader.CountParams): Promise<TenantDataReader.CountResult> {
        const { keyValues } = this.tables;
        await keyValues.ensure();
        const query = keyValues.query().where("scope", this.scopeTenant.getId());
        const [{ count }] = await KeyValuesTable.whereLive(query, now).count({ count: "*" });
        return { count: Number(count), next: null };
    }

    /* No index has the scope. */
    private async listKeys(): Promise<string[]> {
        const { keyValues } = this.tables;
        await keyValues.ensure();
        return keyValues.query().where("scope", this.scopeTenant.getId()).pluck("key");
    }

    private async readRecords(
        keys: string[],
        now: Date
    ): Promise<TenantDataRecord<StoredKeyValueData>[]> {
        const { keyValues, keyValueCollections } = this.tables;
        await keyValueCollections.ensure();
        const rows = await keyValues.listWithCollection(
            keys,
            this.scopeTenant.getId(),
            keyValueCollections
        );
        // In the order of the keys, because a copy can continue after any of the records.
        rows.sort((a, b) => keys.indexOf(a.key) - keys.indexOf(b.key));
        return rows.map(row => {
            const keyValue = StoredKeyValue.from({
                key: row.key,
                value: KeyValuesTable.parseValue(row.value),
                collection: row.collection,
                expiresAt: row.expiresAt?.toISOString() ?? null
            });
            return keyValue.toRecord(row.key, now);
        });
    }
}

export const PgKeyValuesReader = TenantDataReader.createImplementation({
    implementation: PgKeyValuesReaderImpl,
    dependencies: [CoreTables, ScopeTenant]
});
