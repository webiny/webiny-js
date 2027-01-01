import { KnexClient } from "@webiny/api-core-sql";
import { SqlSchemaConfig } from "@webiny/api-core-sql";
import { CopiedAuditLogsTable } from "./abstractions.js";
import { AuditLogsTable } from "~/AuditLogsTable.js";
import { createTableManager } from "~/createTableManager.js";

class CopiedAuditLogsTableImpl extends AuditLogsTable implements CopiedAuditLogsTable.Interface {
    public constructor(knex: KnexClient.Interface, schemaConfig?: SqlSchemaConfig.Interface) {
        const schemaManaged = schemaConfig?.isManaged() === true;
        super(knex.client, createTableManager(knex, schemaConfig, schemaManaged));
    }
}

export const PgCopiedAuditLogsTable = CopiedAuditLogsTable.createImplementation({
    implementation: CopiedAuditLogsTableImpl,
    dependencies: [KnexClient, [SqlSchemaConfig, { optional: true }]]
});
