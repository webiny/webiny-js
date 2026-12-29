import type { DynamoDBDocument } from "@webiny/aws-sdk/client-dynamodb/index.js";
import { StoredKeyValue } from "@webiny/api-core/domain/keyValueStore/StoredKeyValue.js";
import type { StoredKeyValueData } from "@webiny/api-core/domain/keyValueStore/StoredKeyValue.js";
import { KEY_VALUES } from "@webiny/api-core/domain/tenancy/coreDataKinds.js";
import { TenantDataPage } from "@webiny/api-core/domain/tenancy/TenantDataPage.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { DynamoDBClient } from "@webiny/db-dynamodb";
import { TableScanPlace } from "~/domain/TableScanPlace.js";
import type { TableKey } from "~/domain/TableScanPlace.js";
import { KeyValueStoreDynamoTable } from "~/keyValueStore/KeyValueStoreDynamoTable.js";

/* Scanned at the same time: the table has the data of every tenant. */
const SEGMENTS = 8;

interface KeyValueItem extends TableKey {
    data: { key: string; value: unknown; scope: string };
    GSI1_PK?: string;
    /* In seconds. */
    expiresAt?: number;
}

interface SegmentPage {
    segment: number;
    items: KeyValueItem[];
    lastKey: TableKey | null;
}

/*
 * No index has these records, so all pages together scan the whole table once. A record's cursor is the
 * place of the scan after it, so a copy continues there in any process.
 */
class DdbKeyValuesReaderImpl implements TenantDataReader.Interface<StoredKeyValueData> {
    public readonly kind = KEY_VALUES;
    private readonly client: DynamoDBDocument;
    private readonly table: KeyValueStoreDynamoTable<KeyValueItem["data"]>;

    public constructor(
        db: DynamoDBClient.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {
        this.client = db.client;
        this.table = new KeyValueStoreDynamoTable<KeyValueItem["data"]>(db.client);
    }

    /*
     * One page of the table per segment, which DynamoDB ends at 1 MB each. It has everything of the
     * tenant that was in them, whatever `limit` and `maxBytes` are, because the rest would be scanned
     * again. It can have no records and still not be the last page.
     */
    public async read({
        after,
        now
    }: TenantDataReader.Params): Promise<TenantDataReader.Page<StoredKeyValueData>> {
        let place = after === null ? TableScanPlace.start(SEGMENTS) : TableScanPlace.parse(after);
        const records: TenantDataRecord<StoredKeyValueData>[] = [];
        for (const { segment, items, lastKey } of await this.scanSegments(place)) {
            for (const item of items) {
                const cursor = place.moveTo(segment, { PK: item.PK, SK: item.SK }).toString();
                records.push(this.toKeyValue(item).toRecord(cursor, now));
            }
            place = place.moveTo(segment, lastKey);
        }
        const next = place.isAtEnd() ? null : place.toString();
        return TenantDataPage.empty<StoredKeyValueData>().withMore(records, next);
    }

    public async find({
        keys,
        now
    }: TenantDataReader.FindParams): Promise<TenantDataRecord<StoredKeyValueData>[]> {
        const scope = this.scopeTenant.getId();
        const found = await Promise.all(
            keys.map(async key => {
                const scopedKey = this.table.createScopedKey(key, scope);
                const { Item } = await this.client.get({
                    TableName: this.table.getEntity().table.name,
                    Key: this.table.createKeys({ scopedKey }),
                    ConsistentRead: true
                });
                const item = Item as KeyValueItem | undefined;
                // Another scope can start with this tenant's id and a colon.
                return item?.data.scope === scope ? this.toKeyValue(item).toRecord(key, now) : null;
            })
        );
        return found.filter(record => record !== null);
    }

    /* It would take a scan of the whole table, just as the copy does. */
    public async count(): Promise<TenantDataReader.CountResult> {
        return { count: null, next: null };
    }

    private scanSegments(place: TableScanPlace): Promise<SegmentPage[]> {
        const scope = this.scopeTenant.getId();
        const prefix = this.table.createKeyPrefix(scope);
        const pages = place.openSegments().map(async ({ segment, startKey }) => {
            const { Items = [], LastEvaluatedKey } = await this.client.scan({
                TableName: this.table.getEntity().table.name,
                Segment: segment,
                TotalSegments: place.totalSegments,
                ExclusiveStartKey: startKey,
                // The scope too: another one can start with this tenant's id and a colon.
                FilterExpression: "begins_with(#pk, :prefix) AND #data.#scope = :scope",
                ExpressionAttributeNames: { "#pk": "PK", "#data": "data", "#scope": "scope" },
                ExpressionAttributeValues: { ":prefix": prefix, ":scope": scope }
            });
            return {
                segment,
                items: Items as KeyValueItem[],
                lastKey: (LastEvaluatedKey as TableKey | undefined) ?? null
            };
        });
        return Promise.all(pages);
    }

    private toKeyValue({ PK, GSI1_PK, data, expiresAt }: KeyValueItem): StoredKeyValue {
        const scope = this.scopeTenant.getId();
        return StoredKeyValue.from({
            // Not the one in `data`, which is `null` for an empty key.
            key: this.table.parsePartitionKey(scope, PK),
            value: data.value,
            collection: this.table.parseListPartitionKey(scope, GSI1_PK),
            expiresAt: this.table.parseExpiresAt(expiresAt)?.toISOString() ?? null
        });
    }
}

export const DdbKeyValuesReader = TenantDataReader.createImplementation({
    implementation: DdbKeyValuesReaderImpl,
    dependencies: [DynamoDBClient, ScopeTenant]
});
