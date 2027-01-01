import type { Knex } from "knex";
import type { StoredKeyValueData } from "@webiny/api-core/domain/keyValueStore/StoredKeyValue.js";
import { KEY_VALUES } from "@webiny/api-core/domain/tenancy/coreDataKinds.js";
import { Expiry } from "@webiny/api-core/domain/tenancy/Expiry.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CopiedRecords } from "./abstractions.js";
import { CoreTables } from "./abstractions.js";
import { PgTenantDataWriter } from "./PgTenantDataWriter.js";
import type { ReadContentsOptions } from "./PgTenantDataWriter.js";
import type { StoreMode } from "./PgTenantDataWriter.js";
import { KnexClient } from "~/feature/KnexClient/index.js";
import { KeyValueCollectionsTable } from "~/keyValueStore/KeyValueCollectionsTable.js";
import { KeyValuesTable } from "~/keyValueStore/KeyValuesTable.js";

const INSERT_BATCH = 100;

class KeyValuesWriterImpl
    extends PgTenantDataWriter<StoredKeyValueData>
    implements TenantDataWriter.Interface<StoredKeyValueData>
{
    public override readonly kind = KEY_VALUES;

    public constructor(
        knex: KnexClient.Interface,
        copied: CopiedRecords.Interface,
        private readonly tables: CoreTables.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {
        super(knex, copied);
    }

    protected override async ensureTables(): Promise<void> {
        await this.tables.keyValues.ensure();
        await this.tables.keyValueCollections.ensure();
    }

    protected override async clearPart(): Promise<boolean> {
        const { keyValues, keyValueCollections } = this.tables;
        const scope = this.scopeTenant.getId();
        await this.knex.client.transaction(async trx => {
            await keyValues.query(trx).where({ scope }).delete();
            await keyValueCollections.query(trx).where({ scope }).delete();
        });
        return false;
    }

    protected override async count(): Promise<number> {
        const rows = this.tables.keyValues.query().where({ scope: this.scopeTenant.getId() });
        const [{ count }] = await rows.count({ count: "*" });
        return Number(count);
    }

    protected override async prepare(): Promise<void> {}

    /* The value as it's read again: without what JSON doesn't have. */
    protected override toContent({
        key,
        value,
        collection,
        expiresAt
    }: StoredKeyValueData): unknown {
        const storedValue = KeyValuesTable.parseValue(KeyValuesTable.toStoredValue(value));
        return { key, value: storedValue, collection, expiresAt: Expiry.from(expiresAt).toDate() };
    }

    protected override async readContents(
        keys: string[],
        options: ReadContentsOptions
    ): Promise<Map<string, unknown>> {
        const { keyValues, keyValueCollections } = this.tables;
        const scope = this.scopeTenant.getId();
        const rows = await keyValues.listWithCollection(keys, scope, keyValueCollections, options);
        return new Map(
            rows.map(({ key, value, collection, expiresAt }) => {
                return [
                    key,
                    { key, value: KeyValuesTable.parseValue(value), collection, expiresAt }
                ];
            })
        );
    }

    protected override async store(
        trx: Knex.Transaction,
        records: StoredKeyValueData[],
        _prepared: void,
        mode: StoreMode
    ): Promise<void> {
        const { keyValues, keyValueCollections } = this.tables;
        const scope = this.scopeTenant.getId();
        for (let start = 0; start < records.length; start += INSERT_BATCH) {
            const batch = records.slice(start, start + INSERT_BATCH);
            const rows = batch.map(({ key, value, expiresAt }) => {
                return KeyValuesTable.toRow({
                    key,
                    scope,
                    value,
                    expiresAt: Expiry.from(expiresAt).toDate()
                });
            });
            const insert = keyValues.query(trx).insert(rows);
            await (mode === "add" ? insert : insert.onConflict("scopedKey").merge());

            // One that was written before may have been in a collection.
            const scopedKeys = rows.map(row => row.scopedKey);
            await keyValueCollections.query(trx).whereIn("scopedKey", scopedKeys).delete();
            const members = batch.flatMap(({ key, collection }) => {
                return collection === null
                    ? []
                    : [KeyValueCollectionsTable.toRow({ key, scope, collection })];
            });
            if (members.length > 0) {
                await keyValueCollections.query(trx).insert(members);
            }
        }
    }

    protected override async delete(trx: Knex.Transaction, keys: string[]): Promise<void> {
        const { keyValues, keyValueCollections } = this.tables;
        const scope = this.scopeTenant.getId();
        const scopedKeys = keys.map(key => KeyValuesTable.createScopedKey(key, scope));
        await keyValues.query(trx).whereIn("scopedKey", scopedKeys).delete();
        await keyValueCollections.query(trx).whereIn("scopedKey", scopedKeys).delete();
    }
}

export const KeyValuesWriter = TenantDataWriter.createImplementation({
    implementation: KeyValuesWriterImpl,
    dependencies: [KnexClient, CopiedRecords, CoreTables, ScopeTenant]
});
