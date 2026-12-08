import { createTable } from "@webiny/db-dynamodb";
import { type IEntityQueryAllParams } from "@webiny/db-dynamodb";
import WebinyError from "@webiny/error";
import { createTenantEntity } from "./definitions/tenantEntity.js";
import type { CreateTenancyStorageOperations } from "./types.js";
import { ENTITIES } from "./types.js";
import type { ListTenantsStorageParams } from "@webiny/api-core/types/tenancy.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { TenantPath } from "@webiny/api-core/features/tenancy/shared/TenantPath.js";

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
                        PK: `T#${id}`,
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
                PK: `T#${data.id}`,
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
            const tenantPK = `T#${data.id}`;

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

        async deleteTenant(id: string): Promise<void> {
            await entities.tenants.delete({
                PK: `T#${id}`,
                SK: "A"
            });
        }
    };
};
