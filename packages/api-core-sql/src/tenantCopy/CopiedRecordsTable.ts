import type { Knex } from "knex";
import { CopiedRecord } from "@webiny/api-core/domain/tenancy/CopiedRecord.js";
import type { CopiedRecordData } from "@webiny/api-core/domain/tenancy/CopiedRecord.js";
import { Expiry } from "@webiny/api-core/domain/tenancy/Expiry.js";
import { SqlTable } from "~/SqlTable.js";
import type { TableManager } from "~/TableManager.js";

export interface ICopiedRecordRow extends Omit<CopiedRecordData, "expiresAt"> {
    tenant: string;
    kind: string;
    expiresAt: Date | string | null;
}

/* The fingerprints of what a move wrote, one small row per record. Only on Postgres. */
export class CopiedRecordsTable extends SqlTable<ICopiedRecordRow> {
    public constructor(knex: Knex, tableManager: TableManager) {
        super({
            knex,
            tableManager,
            name: "webiny_tenant_copied_records",
            creator: table => {
                table.text("tenant").notNullable();
                table.text("kind").notNullable();
                table.text("key").notNullable();
                table.text("source");
                table.text("target");
                table.datetime("expiresAt");
                table.integer("seenIn").notNullable();
                table.integer("changedIn");
                table.text("change");
                table.text("conflict");
                table.text("conflictField");
                table.primary(["tenant", "kind", "key"]);
            }
        });
    }

    public toRow(tenant: string, kind: string, record: CopiedRecord): ICopiedRecordRow {
        return { tenant, kind, ...record.toData() };
    }

    public toRecord(row: ICopiedRecordRow): CopiedRecord {
        const { tenant: _tenant, kind: _kind, expiresAt, ...data } = row;
        return CopiedRecord.from({
            ...data,
            expiresAt: Expiry.from(expiresAt).toISOString()
        });
    }
}
