import type { Knex } from "knex";
import { createAbstraction } from "@webiny/feature/api";
import type { IAuditLog } from "@webiny/api-audit-logs/storage/types.js";
import type { IAuditLogRow } from "~/AuditLogsTable.js";

export interface ICopiedAuditLogsTable {
    /* With the storage's prefix. */
    readonly name: string;
    ensure(): Promise<void>;
    query(db?: Knex): Knex.QueryBuilder<IAuditLogRow, IAuditLogRow[]>;
    listByIds(
        ids: string[],
        tenant: string,
        options?: { db?: Knex; lock?: boolean }
    ): Promise<IAuditLogRow[]>;
    listIdsOfOthers(ids: string[], tenant: string, db?: Knex): Promise<string[]>;
    toRow(log: IAuditLog): IAuditLogRow;
    toLog(row: IAuditLogRow): IAuditLog;
}

/* The audit logs table on the container's connection and table settings. */
export const CopiedAuditLogsTable = createAbstraction<ICopiedAuditLogsTable>(
    "AuditLogs/Sql/CopiedAuditLogsTable"
);

export namespace CopiedAuditLogsTable {
    export type Interface = ICopiedAuditLogsTable;
}
