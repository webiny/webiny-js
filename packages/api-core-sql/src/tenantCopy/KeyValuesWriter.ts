import type { StoredKeyValueData } from "@webiny/api-core/domain/keyValueStore/StoredKeyValue.js";
import { KEY_VALUES } from "@webiny/api-core/domain/tenancy/coreDataKinds.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CoreTables } from "./abstractions.js";
import { KnexClient } from "~/feature/KnexClient/index.js";
import { KeyValueCollectionsTable } from "~/keyValueStore/KeyValueCollectionsTable.js";
import type { IKeyValueCollectionRow } from "~/keyValueStore/KeyValueCollectionsTable.js";
import { KeyValuesTable } from "~/keyValueStore/KeyValuesTable.js";
import type { IKeyValueRow } from "~/keyValueStore/KeyValuesTable.js";

const INSERT_BATCH = 100;

class KeyValuesWriterImpl implements TenantDataWriter.Interface<StoredKeyValueData> {
    public readonly kind = KEY_VALUES;

    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly tables: CoreTables.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async clear(): Promise<TenantDataWriter.ClearResult> {
        await this.ensureTables();
        const { keyValues, keyValueCollections } = this.tables;
        const scope = this.scopeTenant.getId();
        await this.knex.client.transaction(async trx => {
            await keyValues.query(trx).where({ scope }).delete();
            await keyValueCollections.query(trx).where({ scope }).delete();
        });
        return { hasMore: false };
    }

    public async write(records: TenantDataWriter.Record<StoredKeyValueData>[]): Promise<void> {
        await this.ensureTables();
        const { keyValues, keyValueCollections } = this.tables;
        const scope = this.scopeTenant.getId();
        const rows: IKeyValueRow[] = [];
        const members: IKeyValueCollectionRow[] = [];
        for (const { data } of records) {
            const { key, value, collection } = data;
            const expiresAt = data.expiresAt === null ? null : new Date(data.expiresAt);
            rows.push(KeyValuesTable.toRow({ key, scope, value, expiresAt }));
            if (collection !== null) {
                members.push(KeyValueCollectionsTable.toRow({ key, scope, collection }));
            }
        }

        const scopedKeys = rows.map(row => row.scopedKey);
        await this.knex.client.transaction(async trx => {
            // A record that was written before may have been in a collection.
            await keyValueCollections.query(trx).whereIn("scopedKey", scopedKeys).delete();
            await keyValues.query(trx).whereIn("scopedKey", scopedKeys).delete();
            await trx.batchInsert(keyValues.name, rows, INSERT_BATCH);
            await trx.batchInsert(keyValueCollections.name, members, INSERT_BATCH);
        });
    }

    public async count({
        now
    }: TenantDataWriter.CountParams): Promise<TenantDataWriter.CountResult> {
        await this.ensureTables();
        const count = await this.tables.keyValues.countLive(this.scopeTenant.getId(), now);
        return { counts: { [this.kind.id]: count }, next: null };
    }

    private async ensureTables(): Promise<void> {
        await this.tables.keyValues.ensure();
        await this.tables.keyValueCollections.ensure();
    }
}

export const KeyValuesWriter = TenantDataWriter.createImplementation({
    implementation: KeyValuesWriterImpl,
    dependencies: [KnexClient, CoreTables, ScopeTenant]
});
