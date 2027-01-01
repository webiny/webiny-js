import { createFeature } from "@webiny/feature/api";
import { PgCopiedAuditLogsTable } from "./CopiedAuditLogsTable.js";
import { PgAuditLogConflictFinder } from "./PgAuditLogConflictFinder.js";
import { PgAuditLogsReader } from "./PgAuditLogsReader.js";
import { PgAuditLogsWriter } from "./PgAuditLogsWriter.js";

/* Tenants can move away from Postgres, and to it. Not registered on SQLite. */
export const PgAuditLogsTenantCopyFeature = createFeature({
    name: "AuditLogsSql/PgTenantCopy",
    register(container) {
        container.register(PgCopiedAuditLogsTable);
        container.register(PgAuditLogsReader);
        container.register(PgAuditLogsWriter);
        container.register(PgAuditLogConflictFinder);
    }
});
