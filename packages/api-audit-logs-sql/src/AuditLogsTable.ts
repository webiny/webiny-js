import type { Knex } from "knex";
import type { IAuditLog } from "@webiny/api-audit-logs/storage/types.js";
import type { IAuditLogCreatedBy } from "@webiny/api-audit-logs/storage/types.js";
import { SqlTable } from "@webiny/api-core-sql/SqlTable.js";
import type { TableManager } from "@webiny/api-core-sql/TableManager.js";

export interface IAuditLogRow {
    id: string;
    tenant: string;
    createdBy: string;
    createdOn: string;
    app: string;
    action: string;
    message: string;
    entity: string;
    entityId: string;
    tags: string;
    expiresAt: string;
    content: string;
}

export class AuditLogsTable extends SqlTable<IAuditLogRow> {
    public constructor(knex: Knex, tableManager: TableManager) {
        super({
            knex,
            tableManager,
            name: "webiny_audit_logs",
            creator: table => {
                table.text("id").primary();
                table.text("tenant").notNullable();
                table.text("createdBy").notNullable();
                table.datetime("createdOn").notNullable();
                table.text("app").notNullable();
                table.text("action").notNullable();
                table.text("message").notNullable();
                table.text("entity").notNullable();
                table.text("entityId").notNullable();
                table.text("tags").notNullable();
                table.datetime("expiresAt").notNullable();
                table.text("content").notNullable();
            }
        });
    }

    /* How many of the tenant's logs haven't expired by `now`. */
    public async countLive(tenant: string, now: Date): Promise<number> {
        const [{ count }] = await this.query()
            .where({ tenant })
            .where("expiresAt", ">", now.toISOString())
            .count({ count: "*" });
        return Number(count);
    }

    public toRow(log: IAuditLog): IAuditLogRow {
        return {
            id: log.id,
            tenant: log.tenant,
            createdBy: JSON.stringify(log.createdBy),
            createdOn: log.createdOn.toISOString(),
            app: log.app,
            action: log.action,
            message: log.message,
            entity: log.entity,
            entityId: log.entityId,
            tags: JSON.stringify(log.tags),
            expiresAt: log.expiresAt.toISOString(),
            content: log.content
        };
    }

    public toLog(row: IAuditLogRow): IAuditLog {
        return {
            id: row.id,
            tenant: row.tenant,
            createdBy: JSON.parse(row.createdBy) as IAuditLogCreatedBy,
            createdOn: new Date(row.createdOn),
            app: row.app,
            action: row.action,
            message: row.message,
            entity: row.entity,
            entityId: row.entityId,
            tags: JSON.parse(row.tags) as string[],
            expiresAt: new Date(row.expiresAt),
            content: row.content
        };
    }
}
