import type { Knex } from "knex";
import type { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import type { TableManager } from "@webiny/api-core-sql/TableManager.js";
import type {
    IStorage,
    IStorageFetchParams,
    IStorageFetchResult,
    IStorageStoreParams,
    IStorageStoreResult,
    IStorageListParams,
    IStorageListResult
} from "@webiny/api-audit-logs/storage/abstractions/Storage.js";
import { AuditLogsTable } from "~/AuditLogsTable.js";

export class SqliteStorage implements IStorage {
    private readonly knex: Knex;
    private readonly table: AuditLogsTable;
    private readonly scopeTenant: ScopeTenant.Interface;

    public constructor(params: {
        knex: Knex;
        tableManager: TableManager;
        /** The tenant the storage acts on: its tenant scope's. The schema setup runs without one. */
        scopeTenant: ScopeTenant.Interface;
    }) {
        this.knex = params.knex;
        this.table = new AuditLogsTable(params.knex, params.tableManager);
        this.scopeTenant = params.scopeTenant;
    }

    public async fetch(params: IStorageFetchParams): Promise<IStorageFetchResult> {
        await this.table.ensure();

        try {
            const row = await this.table
                .query()
                .where("id", params.id)
                .andWhere("tenant", this.scopeTenant.getId())
                .first();

            if (!row) {
                return {
                    error: new Error(`Audit log with id "${params.id}" not found.`),
                    success: false
                };
            }

            const auditLog = this.table.toLog(row);

            return {
                data: auditLog,
                success: true
            };
        } catch (error) {
            return {
                error: error as Error,
                success: false
            };
        }
    }

    public async store(params: IStorageStoreParams): Promise<IStorageStoreResult> {
        await this.table.ensure();

        try {
            // Stored with its scope's tenant, whatever tenant it carries.
            const tenant = this.scopeTenant.getId();
            const row = this.table.toRow({ ...params.data, tenant });

            // In a transaction, so a connection that retries lost connections can repeat the write. It
            // can't repeat a write outside one: nothing would tell whether that one was saved.
            await this.knex.transaction(async trx => {
                const saved = await this.table
                    .query(trx)
                    .insert(row)
                    .onConflict("id")
                    .merge()
                    .where(`${this.table.name}.tenant`, tenant)
                    .returning("id");

                // The ID is another tenant's log, which the `where` left as it is.
                if (saved.length === 0) {
                    throw new Error(`Audit log ID "${row.id}" is already in use.`);
                }
            });

            return {
                data: { ...params.data, tenant },
                success: true
            };
        } catch (error) {
            return {
                error: error as Error,
                success: false
            };
        }
    }

    public async list(params: IStorageListParams): Promise<IStorageListResult> {
        await this.table.ensure();

        try {
            const limit = params.limit || 100;

            const query = this.table.query().where("tenant", this.scopeTenant.getId());

            if (params.app) {
                query.andWhere("app", params.app);
            }

            if (params.entity) {
                query.andWhere("entity", params.entity);
            }

            if (params.action) {
                query.andWhere("action", params.action);
            }

            if (params.entityId) {
                /* Match by entity type prefix — strip the record ID after #. */
                const entityPrefix = params.entityId.split("#")[0];
                query.andWhere("entityId", "LIKE", `${entityPrefix}%`);
            }

            if (params.createdBy) {
                query.andWhere("createdBy", "LIKE", `%"id":"${params.createdBy}"%`);
            }

            if ("createdOn_gte" in params && params.createdOn_gte) {
                query.andWhere("createdOn", ">=", params.createdOn_gte.toISOString());
            }

            if ("createdOn_lte" in params && params.createdOn_lte) {
                query.andWhere("createdOn", "<=", params.createdOn_lte.toISOString());
            }

            const sortDirection = params.sort === "DESC" ? "desc" : "asc";

            query.orderBy("createdOn", sortDirection);

            // Fetch one extra row to detect if there are more items.
            query.limit(limit + 1);

            if (params.after) {
                const afterRow = await this.table.query().where("id", params.after).first();

                if (afterRow) {
                    if (sortDirection === "asc") {
                        query.andWhere("createdOn", ">", afterRow.createdOn);
                    } else {
                        query.andWhere("createdOn", "<", afterRow.createdOn);
                    }
                }
            }

            const rows = await query;

            const hasMoreItems = rows.length > limit;

            if (hasMoreItems) {
                rows.pop();
            }

            const data = rows.map(row => this.table.toLog(row));

            const lastItem = data[data.length - 1];
            const after = hasMoreItems && lastItem ? lastItem.id : undefined;

            return {
                data,
                meta: {
                    after,
                    hasMoreItems
                },
                success: true
            };
        } catch (error) {
            return {
                error: error as Error,
                success: false
            };
        }
    }
}
