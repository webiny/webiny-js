import type { Knex } from "knex";
import { SqlTable } from "~/SqlTable.js";
import type { TableManager } from "~/TableManager.js";

export interface ITenantCopyRow {
    tenant: string;
    copyId: string;
    /* The last round that was started. */
    round: number;
}

/* Which move the data of a tenant comes from, while the move lasts. Only on Postgres. */
export class TenantCopiesTable extends SqlTable<ITenantCopyRow> {
    public constructor(knex: Knex, tableManager: TableManager) {
        super({
            knex,
            tableManager,
            name: "webiny_tenant_copies",
            creator: table => {
                table.text("tenant").primary().notNullable();
                table.text("copyId").notNullable();
                table.integer("round").notNullable();
            }
        });
    }
}
