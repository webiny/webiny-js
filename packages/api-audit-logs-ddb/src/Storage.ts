import type { DynamoDBDocument } from "@webiny/aws-sdk/client-dynamodb/index.js";
import { createEntity } from "~/entity.js";
import type {
    IStorage,
    IStorageFetchParams,
    IStorageFetchResult,
    IStorageListParams,
    IStorageListResult,
    IStorageStoreParams,
    IStorageStoreResult
} from "@webiny/api-audit-logs/storage/abstractions/Storage.js";
import type { IAuditLog } from "@webiny/api-audit-logs/storage/types.js";
import type { IStorageItem } from "~/types.js";
import { Converter } from "~/Converter.js";
import { AuditLogsPartitionKey } from "~/domain/AuditLogsPartitionKey.js";
import { createAccessPatterns } from "~/accessPatterns/index.js";
import { AccessPatternHandler } from "~/AccessPatternHandler.js";
import { ListSuccessResult } from "~/results/index.js";
import { CompressionHandler } from "@webiny/utils/exports/api.js";
import type { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";

export interface IStorageParams {
    compressionHandler: CompressionHandler.Interface;
    client: DynamoDBDocument;
    tableName: string | undefined;
    /** The tenant the storage acts on: its tenant scope's. */
    scopeTenant: ScopeTenant.Interface;
}

export interface IListByIdParams {
    /* The last id of the page before, or `null` for the first page. */
    after: string | null;
    limit: number;
}

export interface IListByIdResult {
    logs: IAuditLog[];
    /* `null` after the last page. */
    next: string | null;
}

export interface IListIdsResult {
    logs: Pick<IAuditLog, "id" | "expiresAt">[];
    /* `null` after the last page. */
    next: string | null;
}

/**
 * The entity, built once per client and table: the storage itself is built per tenant scope.
 */
const entities = new WeakMap<DynamoDBDocument, Map<string, ReturnType<typeof createEntity>>>();

const getEntity = (client: DynamoDBDocument, tableName: string | undefined) => {
    let byTable = entities.get(client);
    if (!byTable) {
        byTable = new Map();
        entities.set(client, byTable);
    }
    const key = tableName ?? "";
    let created = byTable.get(key);
    if (!created) {
        created = createEntity({ client, tableName, gsiAmount: 10 });
        byTable.set(key, created);
    }
    return created;
};

export class Storage implements IStorage {
    private readonly client: DynamoDBDocument;
    private readonly entity;
    private readonly converter;
    private readonly patternHandler;
    private readonly scopeTenant: ScopeTenant.Interface;

    public constructor(params: IStorageParams) {
        const { entity } = getEntity(params.client, params.tableName);

        this.client = params.client;
        this.entity = entity;
        this.scopeTenant = params.scopeTenant;

        const patterns = createAccessPatterns({
            entity
        });
        this.patternHandler = new AccessPatternHandler({
            patterns
        });

        this.converter = new Converter({
            compressionHandler: params.compressionHandler,
            patternHandler: this.patternHandler
        });
    }

    public async fetch(params: IStorageFetchParams): Promise<IStorageFetchResult> {
        const { id } = params;

        try {
            const tenant = this.scopeTenant.getId();
            const result = await this.entity.get({
                PK: AuditLogsPartitionKey.from(tenant).toString(),
                SK: `${id}`
            });
            if (!result) {
                return {
                    error: new Error(`Audit log entry "${id}" not found.`),
                    success: false
                };
            }
            return {
                data: await this.converter.oneFromStorage(result),
                success: true
            };
        } catch (ex) {
            return {
                error: ex,
                success: false
            };
        }
    }

    public async store(params: IStorageStoreParams): Promise<IStorageStoreResult> {
        const auditLog = structuredClone(params.data);

        try {
            // Stored with its scope's tenant, whatever tenant it carries.
            auditLog.tenant = this.scopeTenant.getId();
            const item = await this.converter.oneToStorage(auditLog);
            await this.entity.put(item);
        } catch (ex) {
            return {
                error: ex,
                success: false
            };
        }

        return {
            success: true,
            data: auditLog
        };
    }

    public async list(params: IStorageListParams): Promise<IStorageListResult> {
        try {
            const result = await this.patternHandler.handle({
                ...params,
                tenant: this.scopeTenant.getId()
            });

            return ListSuccessResult.create({
                data: await this.converter.listFromStorage(result.items),
                lastEvaluatedKey: result.lastEvaluatedKey
            });
        } catch (ex) {
            return {
                error: ex,
                success: false
            };
        }
    }

    /* Every log of the scope's tenant, in the order of their ids. Throws, unlike the methods above. */
    public async listById({ after, limit }: IListByIdParams): Promise<IListByIdResult> {
        const PK = AuditLogsPartitionKey.from(this.scopeTenant.getId()).toString();
        const { items, lastEvaluatedKey } = await this.entity.queryPerPage<IStorageItem>({
            partitionKey: PK,
            options: {
                limit,
                startKey: after === null ? undefined : { PK, SK: after },
                consistent: true
            }
        });
        const logs = items.map(item => this.toCopiedLog(item));
        return { logs: await Promise.all(logs), next: lastEvaluatedKey?.SK ?? null };
    }

    /* Leaves out the ones that are gone. Throws too. */
    public async findByIds(ids: string[]): Promise<IAuditLog[]> {
        const PK = AuditLogsPartitionKey.from(this.scopeTenant.getId()).toString();
        const logs = ids.map(async SK => {
            const { Item } = await this.client.get({
                TableName: this.entity.table.name,
                Key: { PK, SK },
                ConsistentRead: true
            });
            return Item ? this.toCopiedLog(Item as IStorageItem) : null;
        });
        return (await Promise.all(logs)).filter(log => log !== null);
    }

    /* The same logs in the same order, but it leaves their content in the database. Throws too. */
    public async listIds({ after, limit }: IListByIdParams): Promise<IListIdsResult> {
        const PK = AuditLogsPartitionKey.from(this.scopeTenant.getId()).toString();
        const { Items = [], LastEvaluatedKey } = await this.client.query({
            TableName: this.entity.table.name,
            Limit: limit,
            ExclusiveStartKey: after === null ? undefined : { PK, SK: after },
            ConsistentRead: true,
            KeyConditionExpression: "PK = :pk",
            ProjectionExpression: "#data.#id, #data.#expiresAt",
            ExpressionAttributeNames: { "#data": "data", "#id": "id", "#expiresAt": "expiresAt" },
            ExpressionAttributeValues: { ":pk": PK }
        });
        const logs = (Items as Pick<IStorageItem, "data">[]).map(({ data }) => {
            return { id: data.id, expiresAt: new Date(data.expiresAt) };
        });
        return { logs, next: LastEvaluatedKey?.SK ?? null };
    }

    private async toCopiedLog(item: IStorageItem): Promise<IAuditLog> {
        const log = await this.converter.oneFromStorage(item);
        // `null` when it can't be decompressed.
        return { ...log, content: log.content ?? item.data.content };
    }
}

export const createStorage = (params: IStorageParams): IStorage => {
    return new Storage(params);
};
