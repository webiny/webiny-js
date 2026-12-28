import type { Knex } from "knex";
import type {
    ListTenantsStorageParams,
    TenancyStorageOperations,
    Tenant
} from "@webiny/api-core/types/tenancy.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";
import { TenantPath } from "@webiny/api-core/features/tenancy/shared/TenantPath.js";
import WebinyError from "@webiny/error";
import type { TableManager } from "~/TableManager.js";

const TABLE_NAME = "webiny_core_tenants";

const MAX_RECORD_STORAGE_ATTEMPTS = 5;

interface ITenantRow {
    id: string;
    parent: string | null;
    path: string | null;
    createdOn: string;
    data: string;
}

const tenantToRow = (tenant: Tenant): ITenantRow => {
    return {
        id: tenant.id,
        parent: tenant.parent,
        path: TenantPath.fromStored(tenant).toString(),
        createdOn: tenant.createdOn,
        data: JSON.stringify(tenant)
    };
};

/* `LIKE` treats `%` and `_` as wildcards, and ids may contain `_`: match them literally. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, character => `\\${character}`);

const rowToTenant = (row: ITenantRow): Tenant => {
    const tenant = JSON.parse(row.data) as Tenant;

    if (!tenant.tags) {
        tenant.tags = [];
    }

    if (!tenant.description) {
        tenant.description = "";
    }

    tenant.path = TenantPath.fromStored(tenant).toString();
    return tenant;
};

const addPathColumnIfMissing = async (knex: Knex, tableName: string): Promise<void> => {
    if (await knex.schema.hasColumn(tableName, "path")) {
        return;
    }
    if (knex.client.dialect === "postgresql") {
        /* A failed statement would abort a surrounding transaction: don't fail on a race. */
        await knex.raw("ALTER TABLE ?? ADD COLUMN IF NOT EXISTS ?? text", [tableName, "path"]);
        return;
    }
    try {
        await knex.schema.alterTable(tableName, table => {
            table.text("path");
        });
    } catch (error) {
        // Another process added it between the check and the alter.
        if (await knex.schema.hasColumn(tableName, "path")) {
            return;
        }
        throw error;
    }
};

/* Rows written since the column exists always have a path: only older rows are filled in. */
const backfillMissingPaths = async (knex: Knex, tableName: string): Promise<void> => {
    await knex.transaction(async trx => {
        const rows: ITenantRow[] = await trx(tableName).whereNull("path").select("*");
        for (const row of rows) {
            await trx(tableName)
                .where("id", row.id)
                .whereNull("path")
                .update({ path: rowToTenant(row).path });
        }
    });
};

interface CreateStorageOperationsParams {
    knex: Knex;
    tableManager: TableManager;
}

export const createStorageOperations = (
    params: CreateStorageOperationsParams
): TenancyStorageOperations => {
    const { knex, tableManager } = params;

    const ensureTable = tableManager.define(
        TABLE_NAME,
        table => {
            table.text("id").primary().notNullable();
            table.text("parent");
            table.text("path");
            table.text("createdOn").notNullable();
            table.text("data").notNullable();

            table.index(["parent"]);
        },
        /*
         * A table created before tenant paths existed (a local dev database) gets the column, and
         * its rows their paths, which are all derived from `parent` (see `TenantPath.fromStored`).
         * Both steps are re-runnable: a start that died between them, or a second process adding
         * the column at the same time, leaves nothing the next start doesn't finish.
         */
        async (knex, tableName) => {
            await addPathColumnIfMissing(knex, tableName);
            await backfillMissingPaths(knex, tableName);
        }
    );

    const query = () => {
        return knex<ITenantRow>(tableManager.resolve(TABLE_NAME));
    };

    return {
        async getTenantsByIds(ids: readonly string[]): Promise<Tenant[]> {
            await ensureTable();

            try {
                const rows = await query().whereIn("id", ids);

                return rows.map(rowToTenant);
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not get tenants by IDs.",
                    code: "GET_TENANTS_BY_IDS_ERROR",
                    data: {
                        ids
                    }
                });
            }
        },

        async listTenants(params: ListTenantsStorageParams = {}): Promise<Tenant[]> {
            await ensureTable();

            try {
                const qb = query();
                const { parent, descendants } = params;
                const ancestor = parent && descendants ? parent.path : null;

                if (ancestor) {
                    const prefix = escapeLike(ancestor.descendantsPrefix());
                    qb.whereRaw("?? LIKE ? ESCAPE ?", ["path", `${prefix}%`, "\\"]);
                } else if (parent) {
                    qb.where("parent", parent.id);
                }

                qb.orderBy("createdOn", "asc");

                const rows = await qb;
                const tenants = rows.map(rowToTenant);
                if (!ancestor) {
                    return tenants;
                }
                /* SQLite's LIKE ignores case: `root/a/x` must not count as one of `root/A`'s. */
                return tenants.filter(tenant => {
                    return TenantPath.fromStored(tenant).isDescendantOf(ancestor);
                });
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not list tenants.",
                    code: "LIST_TENANTS_ERROR",
                    data: { params }
                });
            }
        },

        async createTenant(data: Tenant): Promise<Tenant> {
            await ensureTable();

            try {
                const row = tenantToRow(data);
                await query().insert(row);

                return data;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not create tenant record.",
                    code: "CREATE_TENANT_ERROR",
                    data: { tenant: data }
                });
            }
        },

        async updateTenant(data: Tenant): Promise<Tenant> {
            await ensureTable();

            try {
                const row = tenantToRow(data);
                await query().where("id", data.id).update(row);

                return data;
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not update tenant record.",
                    code: "UPDATE_TENANT_ERROR",
                    data: { tenant: data }
                });
            }
        },

        async recordTenantStorage(tenant: Tenant, storage: string): Promise<Tenant | null> {
            await ensureTable();

            const { id } = tenant;
            const storageId = TenantStorageId.from(storage);

            try {
                for (let attempt = 0; attempt < MAX_RECORD_STORAGE_ATTEMPTS; attempt++) {
                    const row: ITenantRow | undefined = await query().where("id", id).first();
                    if (!row) {
                        return null;
                    }
                    const stored = rowToTenant(row);
                    if (TenantStorageId.parse(stored.settings?.storage)) {
                        return stored;
                    }

                    stored.settings = storageId.recordIn(stored.settings);
                    // Only over the record just read, so a concurrent change is never lost.
                    const updated = await query()
                        .where({ id, data: row.data })
                        .update({ data: JSON.stringify(stored) });
                    if (updated > 0) {
                        return stored;
                    }
                }
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not record the tenant's storage.",
                    code: "RECORD_TENANT_STORAGE_ERROR",
                    data: { id, storage }
                });
            }

            throw new WebinyError({
                message: `Could not record the storage of tenant "${id}": its record keeps changing.`,
                code: "RECORD_TENANT_STORAGE_ERROR",
                data: { id, storage }
            });
        },

        async deleteTenant(id: string): Promise<void> {
            await ensureTable();

            try {
                await query().where("id", id).delete();
            } catch (err) {
                throw WebinyError.from(err, {
                    message: "Could not delete tenant record.",
                    code: "DELETE_TENANT_ERROR",
                    data: { id }
                });
            }
        }
    };
};
