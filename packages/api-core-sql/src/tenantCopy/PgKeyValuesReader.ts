import { StoredKeyValue } from "@webiny/api-core/domain/keyValueStore/StoredKeyValue.js";
import type { StoredKeyValueData } from "@webiny/api-core/domain/keyValueStore/StoredKeyValue.js";
import { KEY_VALUES } from "@webiny/api-core/domain/tenancy/coreDataKinds.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantDataPageReader } from "@webiny/api-core/features/tenancy/TenantCopy/TenantDataPageReader.js";
import { CoreTables } from "./abstractions.js";
import type { IKeyValueCollectionRow } from "~/keyValueStore/KeyValueCollectionsTable.js";
import { KeyValuesTable } from "~/keyValueStore/KeyValuesTable.js";
import type { IKeyValueRow } from "~/keyValueStore/KeyValuesTable.js";

type ListedRow = Pick<IKeyValueRow, "key" | "value" | "expiresAt"> & {
    collection: IKeyValueCollectionRow["collection"] | null;
};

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

    public async count({
        now
    }: TenantDataReader.CountParams): Promise<TenantDataReader.CountResult> {
        const { keyValues } = this.tables;
        await keyValues.ensure();
        const scope = this.scopeTenant.getId();
        const count = await keyValues.countLive(scope, now, StoredKeyValue.KEYS_LEFT_BEHIND);
        return { counts: { [this.kind.id]: count }, next: null };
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
        const scope = this.scopeTenant.getId();
        await keyValues.ensure();
        await keyValueCollections.ensure();
        const rows: ListedRow[] = await keyValues
            .query()
            .leftJoin({ c: keyValueCollections.name }, "c.scopedKey", `${keyValues.name}.scopedKey`)
            .whereIn(
                `${keyValues.name}.scopedKey`,
                keys.map(key => KeyValuesTable.createScopedKey(key, scope))
            )
            .select(
                `${keyValues.name}.key`,
                `${keyValues.name}.value`,
                `${keyValues.name}.expiresAt`,
                "c.collection"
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
