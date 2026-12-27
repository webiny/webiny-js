import type { DynamoDBDocument } from "@webiny/aws-sdk/client-dynamodb/index.js";
import type { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { StoredEntry } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { StoredEntryRevisionData } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { EntryPartitionKey } from "~/domain/EntryPartitionKey.js";
import { EntrySortKey } from "~/domain/EntrySortKey.js";

/* The index has only the keys of the tenant's items, of every kind, in no useful order. */
const TENANT_INDEX = "GSI_TENANT";
const KEYS_PER_PAGE = 500;
/* DynamoDB takes no more in one request. */
const KEYS_PER_LOOKUP = 100;

interface ItemKey {
    PK: string;
    SK: string;
}

/* What an item says about its entry, without its values. */
interface EntryItemFacts extends ItemKey {
    data: Pick<StoredEntryRevisionData, "expiresAt"> & { modelId: string };
}

interface RevisionsPage {
    /* How many revisions the page has, by the partition key of their entry. */
    revisions: Map<string, number>;
    next: string | null;
}

interface EntryRevisionsCounterParams {
    client: DynamoDBDocument;
    tableName: string;
    tenant: string;
}

/*
 * Counts the revisions of the entries that are copied, by model, with a request for many entries at
 * once. The index lists the revisions, and their entry's latest item has the model.
 *
 * Every page of the index is counted by itself, also when the rest of an entry is on another page.
 */
export class EntryRevisionsCounter {
    public constructor(private readonly params: EntryRevisionsCounterParams) {}

    public async countPage(after: string | null, now: Date): Promise<TenantDataReader.CountResult> {
        const { revisions, next } = await this.readIndexPage(after);
        // An entry without a latest item is damaged, and isn't copied.
        const latest = await this.readLatestItems([...revisions.keys()]);

        const counts = new Map<string, number>();
        for (const { PK, data } of latest) {
            if (StoredEntry.isLeftBehind(data.modelId)) {
                continue;
            }
            // Only if the latest revision has expired, the others matter.
            if (StoredEntry.hasExpired([data], now) && (await this.haveAllExpired(PK, now))) {
                continue;
            }
            counts.set(data.modelId, (counts.get(data.modelId) ?? 0) + revisions.get(PK)!);
        }
        return { counts: Object.fromEntries(counts), next };
    }

    private async readIndexPage(after: string | null): Promise<RevisionsPage> {
        const { client, tableName, tenant } = this.params;
        const { Items = [], LastEvaluatedKey } = await client.query({
            TableName: tableName,
            IndexName: TENANT_INDEX,
            Limit: KEYS_PER_PAGE,
            ExclusiveStartKey: after === null ? undefined : JSON.parse(after),
            KeyConditionExpression: "#tenant = :tenant",
            ExpressionAttributeNames: { "#tenant": TENANT_INDEX },
            ExpressionAttributeValues: { ":tenant": tenant }
        });
        const revisions = new Map<string, number>();
        for (const { PK, SK } of Items as ItemKey[]) {
            if (EntryPartitionKey.parse(tenant, PK) && EntrySortKey.isRevision(SK)) {
                revisions.set(PK, (revisions.get(PK) ?? 0) + 1);
            }
        }
        return { revisions, next: LastEvaluatedKey ? JSON.stringify(LastEvaluatedKey) : null };
    }

    private async readLatestItems(partitionKeys: string[]): Promise<EntryItemFacts[]> {
        const SK = EntrySortKey.latest().toString();
        const lookups: Promise<EntryItemFacts[]>[] = [];
        for (let start = 0; start < partitionKeys.length; start += KEYS_PER_LOOKUP) {
            const keys = partitionKeys.slice(start, start + KEYS_PER_LOOKUP);
            lookups.push(this.readItems(keys.map(PK => ({ PK, SK }))));
        }
        return (await Promise.all(lookups)).flat();
    }

    private async readItems(keys: ItemKey[]): Promise<EntryItemFacts[]> {
        const { client, tableName } = this.params;
        const items: EntryItemFacts[] = [];
        let rest = keys;
        // An answer covers at most 16 MB of items, and always at least one of them.
        while (rest.length > 0) {
            const { Responses, UnprocessedKeys } = await client.batchGet({
                RequestItems: {
                    [tableName]: {
                        Keys: rest,
                        ConsistentRead: true,
                        ProjectionExpression: "PK, SK, #data.#modelId, #data.#expiresAt",
                        ExpressionAttributeNames: {
                            "#data": "data",
                            "#modelId": "modelId",
                            "#expiresAt": "expiresAt"
                        }
                    }
                }
            });
            items.push(...((Responses?.[tableName] ?? []) as EntryItemFacts[]));
            rest = (UnprocessedKeys?.[tableName]?.Keys ?? []) as ItemKey[];
        }
        return items;
    }

    private async haveAllExpired(partitionKey: string, now: Date): Promise<boolean> {
        const { client, tableName } = this.params;
        let startKey: Record<string, unknown> | undefined;
        do {
            const { Items = [], LastEvaluatedKey } = await client.query({
                TableName: tableName,
                ExclusiveStartKey: startKey,
                ConsistentRead: true,
                KeyConditionExpression: "PK = :pk",
                ProjectionExpression: "SK, #data.#expiresAt",
                ExpressionAttributeNames: { "#data": "data", "#expiresAt": "expiresAt" },
                ExpressionAttributeValues: { ":pk": partitionKey }
            });
            const revisions = (Items as EntryItemFacts[])
                .filter(({ SK }) => EntrySortKey.isRevision(SK))
                .map(({ data }) => data);
            if (!StoredEntry.hasExpired(revisions, now)) {
                return false;
            }
            startKey = LastEvaluatedKey;
        } while (startKey);
        return true;
    }
}
