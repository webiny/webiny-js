import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { UnrecognisedRecordsFinder } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { DynamoDBClient } from "@webiny/db-dynamodb";
import { KnownPartitions } from "@webiny/db-dynamodb";
import type { TableKey } from "~/domain/TableScanPlace.js";
import { KeyValueStoreDynamoTable } from "~/keyValueStore/KeyValueStoreDynamoTable.js";

/* The index has only the keys of the tenant's items, of every kind, in no useful order. */
const TENANT_INDEX = "GSI_TENANT";
/* DynamoDB takes no more in one request. */
const KEYS_PER_LOOKUP = 100;

interface IndexPage {
    /* By partition key. The rest of a partition can be on any other page. */
    partitions: Map<string, TableKey[]>;
    next: string | null;
}

/*
 * The records of a project's own code, and entries without an item for their latest revision, which are
 * damaged and can't be copied. It sees only items with the tenant in `GSI_TENANT`.
 *
 * Every page of the index is judged by itself, so nothing is kept between pages, however much the
 * tenant has.
 */
class DdbUnrecognisedRecordsFinderImpl implements UnrecognisedRecordsFinder.Interface {
    /* The main table, which has the key-values too. */
    private readonly tableName: string;

    public constructor(
        private readonly db: DynamoDBClient.Interface,
        private readonly knownPartitions: KnownPartitions.Interface[],
        private readonly scopeTenant: ScopeTenant.Interface
    ) {
        this.tableName = new KeyValueStoreDynamoTable(db.client).getEntity().table.name;
    }

    public async find(after: string | null): Promise<UnrecognisedRecordsFinder.Page> {
        const tenant = this.scopeTenant.getId();
        const { partitions, next } = await this.readIndexPage(tenant, after);

        const unrecognised: TableKey[] = [];
        /* Known, if their main item is somewhere else in the table. */
        const undecided: TableKey[] = [];
        for (const [PK, items] of partitions) {
            const known = this.knownPartitions.find(known => known.has(tenant, PK));
            if (!known) {
                unrecognised.push(...items);
                continue;
            }
            const mainSortKey = known.getMainSortKey?.(tenant, PK) ?? null;
            if (mainSortKey !== null && !items.some(({ SK }) => SK === mainSortKey)) {
                undecided.push({ PK, SK: mainSortKey });
            }
        }

        const found = await this.findExisting(undecided);
        for (const { PK } of undecided) {
            if (!found.has(PK)) {
                unrecognised.push(...partitions.get(PK)!);
            }
        }
        return { keys: unrecognised.map(({ PK, SK }) => `${PK} / ${SK}`), next };
    }

    private async readIndexPage(tenant: string, after: string | null): Promise<IndexPage> {
        const { Items = [], LastEvaluatedKey } = await this.db.client.query({
            TableName: this.tableName,
            IndexName: TENANT_INDEX,
            ExclusiveStartKey: after === null ? undefined : JSON.parse(after),
            KeyConditionExpression: "#tenant = :tenant",
            ExpressionAttributeNames: { "#tenant": TENANT_INDEX },
            ExpressionAttributeValues: { ":tenant": tenant }
        });
        const partitions = new Map<string, TableKey[]>();
        for (const { PK, SK } of Items as TableKey[]) {
            const items = partitions.get(PK) ?? [];
            items.push({ PK, SK });
            partitions.set(PK, items);
        }
        return { partitions, next: LastEvaluatedKey ? JSON.stringify(LastEvaluatedKey) : null };
    }

    /* The partition keys of the items that are in the table. */
    private async findExisting(keys: TableKey[]): Promise<Set<string>> {
        const { tableName } = this;
        const found = new Set<string>();
        for (let start = 0; start < keys.length; start += KEYS_PER_LOOKUP) {
            let rest = keys.slice(start, start + KEYS_PER_LOOKUP);
            // An answer covers at most 16 MB of items, and always at least one of them.
            while (rest.length > 0) {
                const { Responses, UnprocessedKeys } = await this.db.client.batchGet({
                    RequestItems: { [tableName]: { Keys: rest, ProjectionExpression: "PK" } }
                });
                Responses?.[tableName]?.forEach(({ PK }) => found.add(PK));
                rest = (UnprocessedKeys?.[tableName]?.Keys ?? []) as TableKey[];
            }
        }
        return found;
    }
}

export const DdbUnrecognisedRecordsFinder = UnrecognisedRecordsFinder.createImplementation({
    implementation: DdbUnrecognisedRecordsFinderImpl,
    dependencies: [DynamoDBClient, [KnownPartitions, { multiple: true }], ScopeTenant]
});
