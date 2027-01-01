import { createTable, type IEntityQueryAllParams } from "@webiny/db-dynamodb";
import WebinyError from "@webiny/error";
import { createTenantEntity } from "./definitions/tenantEntity.js";
import type { CreateTenancyStorageOperations } from "./types.js";
import { ENTITIES } from "./types.js";
import type { ListTenantsStorageParams, Tenant } from "@webiny/api-core/types/tenancy.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";
import { TenantPath } from "@webiny/api-core/features/tenancy/shared/TenantPath.js";
import { CorePartitionKey } from "~/domain/CorePartitionKey.js";

/* DynamoDB's limit for a sort key, in bytes. */
const MAX_SORT_KEY_BYTES = 1024;

/*
 * The catalog's sort key: `T#` + the parent's path + `#` + createdOn. Root's is `T#null#…` and a
 * first-level tenant's `T#root#…`, exactly the keys written before paths existed, so those records
 * need no backfill. A deeper tenant's is `T#root/A#…`. Ids contain neither `/` nor `#`, so the
 * character after a path tells its children (`T#root/A#…`) from the rest of its subtree
 * (`T#root/A/…`): each is one exact `begins_with`, and a sibling `AB` (`T#root/AB…`) is in neither.
 */
const createGsi1Sk = (tenant: Tenant) => {
    const parentPath = TenantPath.fromStored(tenant).parent();
    return `T#${parentPath ? parentPath.toString() : "null"}#${tenant.createdOn}`;
};

/* The key prefix of the tenant's direct children. */
const childrenKeyPrefix = (path: TenantPath) => `T#${path.toString()}#`;

/* The key prefix of every tenant below the tenant's children (`T#` + its descendants prefix). */
const grandchildrenKeyPrefix = (path: TenantPath) => `T#${path.descendantsPrefix()}`;

const isConditionFailed = (error: unknown): boolean => {
    return (error as { name?: unknown })?.name === "ConditionalCheckFailedException";
};

const setTenantDefaults = (item: Tenant) => {
    if (!item.tags) {
        item.tags = [];
    }

    if (!item.description) {
        item.description = "";
    }

    item.path = TenantPath.fromStored(item).toString();
    return item;
};

/*
 * Sets only the storage, so a concurrent change to the rest of the record is never lost. DynamoDB
 * can't set a value inside a map that isn't there: a record without settings gets them whole.
 */
const createRecordStorageUpdate = (tenant: Tenant, storage: string) => {
    const names = { "#pk": "PK", "#data": "data", "#settings": "settings" };

    if (!tenant.settings) {
        return {
            UpdateExpression: "SET #data.#settings = :settings",
            ConditionExpression:
                "attribute_exists(#pk) AND NOT attribute_type(#data.#settings, :map)",
            ExpressionAttributeNames: names,
            ExpressionAttributeValues: {
                ":settings": TenantStorageId.from(storage).recordIn(tenant.settings),
                ":map": "M"
            }
        };
    }

    return {
        UpdateExpression: "SET #data.#settings.#storage = :storage",
        ConditionExpression: [
            "attribute_exists(#pk)",
            "attribute_type(#data.#settings, :map)",
            "(NOT attribute_type(#data.#settings.#storage, :string) OR #data.#settings.#storage = :empty)"
        ].join(" AND "),
        ExpressionAttributeNames: { ...names, "#storage": "storage" },
        ExpressionAttributeValues: {
            ":storage": storage,
            ":map": "M",
            ":string": "S",
            ":empty": ""
        }
    };
};

export const createStorageOperations: CreateTenancyStorageOperations = params => {
    const { documentClient } = params;

    const tableInstance = createTable({
        name: (process.env.DB_TABLE_TENANCY || process.env.DB_TABLE) as string,
        documentClient
    });

    const entities = {
        tenants: createTenantEntity({
            entityName: ENTITIES.TENANT,
            table: tableInstance.table
        })
    };

    return {
        getTable() {
            return tableInstance;
        },
        getEntities() {
            return entities;
        },

        async getTenantsByIds(ids: string[]): Promise<Tenant[]> {
            const batchReader = entities.tenants.createEntityReader({
                read: ids.map(id => {
                    return {
                        PK: CorePartitionKey.tenant(id).toString(),
                        SK: "A"
                    };
                })
            });
            const tenants = await batchReader.execute();

            return tenants
                .map(item => {
                    return item.data;
                })
                .map(item => {
                    return setTenantDefaults(item);
                });
        },

        async listTenants(params: ListTenantsStorageParams = {}): Promise<Tenant[]> {
            const { parent, descendants } = params;

            const query = async (options: IEntityQueryAllParams["options"]) => {
                const items = await entities.tenants.queryAll({
                    partitionKey: `TENANTS`,
                    options: { index: "GSI1", ...options }
                });
                return items.map(item => setTenantDefaults(item.data));
            };

            if (!parent) {
                return query({ gt: " " });
            }

            const children = await query({ beginsWith: childrenKeyPrefix(parent.path) });
            if (!descendants) {
                return children;
            }
            const deeper = await query({ beginsWith: grandchildrenKeyPrefix(parent.path) });
            return [...children, ...deeper];
        },

        async createTenant(data: Tenant): Promise<Tenant> {
            const keys = {
                PK: CorePartitionKey.tenant(data.id).toString(),
                SK: "A",
                GSI1_PK: "TENANTS",
                GSI1_SK: createGsi1Sk(data),
                GSI_TENANT: data.id
            };

            /* The deeper the tenant, the longer its key: refuse one DynamoDB can't index. */
            if (Buffer.byteLength(keys.GSI1_SK, "utf8") > MAX_SORT_KEY_BYTES) {
                throw new WebinyError({
                    message: `Tenant "${data.id}" is nested too deeply: its path "${data.path}" is too long to be stored.`,
                    code: "TENANT_PATH_TOO_LONG",
                    data: { id: data.id, path: data.path }
                });
            }

            try {
                await entities.tenants.put({
                    TYPE: "tenancy.tenant",
                    ...keys,
                    data
                });

                return data;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not create tenant record.",
                    code: "CREATE_TENANT_ERROR",
                    data: {
                        keys,
                        data
                    }
                });
            }
        },

        async updateTenant(data: Tenant): Promise<Tenant> {
            const tenantPK = CorePartitionKey.tenant(data.id).toString();

            const keys = {
                PK: tenantPK,
                SK: "A",
                GSI1_PK: "TENANTS",
                GSI1_SK: createGsi1Sk(data),
                GSI_TENANT: data.id,
                TYPE: "tenancy.tenant"
            };

            try {
                await entities.tenants.put({
                    ...keys,
                    data
                });
                return data;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not update tenant record.",
                    code: "CREATE_TENANT_ERROR",
                    data: { keys, data }
                });
            }
        },

        async recordTenantStorage(tenant: Tenant, storage: string): Promise<Tenant | null> {
            const TableName = tableInstance.table.name;
            const Key = { PK: CorePartitionKey.tenant(tenant.id).toString(), SK: "A" };

            try {
                const { Attributes } = await documentClient.update({
                    TableName,
                    Key,
                    ...createRecordStorageUpdate(tenant, storage),
                    ReturnValues: "ALL_NEW"
                });
                return setTenantDefaults(Attributes!.data);
            } catch (err) {
                if (!isConditionFailed(err)) {
                    throw WebinyError.from(err, {
                        message: "Could not record the tenant's storage.",
                        code: "RECORD_TENANT_STORAGE_ERROR",
                        data: { id: tenant.id, storage }
                    });
                }
            }

            // The tenant is gone, or another process recorded its storage first.
            const { Item } = await documentClient.get({ TableName, Key, ConsistentRead: true });
            return Item ? setTenantDefaults(Item.data) : null;
        },

        async deleteTenant(id: string): Promise<void> {
            await entities.tenants.delete({
                PK: CorePartitionKey.tenant(id).toString(),
                SK: "A"
            });
        }
    };
};
