import type { Knex } from "knex";
import { SqlTable } from "./SqlTable.js";

export interface CoreRow {
    id: string;
    tenant: string;
    data: string;
}

export interface CoreRecord {
    id: string;
    tenant: string;
}

/* A table with a tenant's records of one kind, whole in `data`. The other columns are for lookups. */
export abstract class CoreTable<
    TRecord extends CoreRecord,
    TRow extends CoreRow
> extends SqlTable<TRow> {
    public abstract toRow(record: TRecord): TRow;

    public toRecord<T extends TRecord = TRecord>(row: Pick<TRow, "data">): T {
        return JSON.parse(row.data) as T;
    }

    /* The columns that no two records of a tenant can share. */
    protected static defineColumns(table: Knex.CreateTableBuilder, uniqueColumns: string[]): void {
        table.text("id").notNullable();
        table.text("tenant").notNullable();
        uniqueColumns.forEach(column => table.text(column).notNullable());
        table.text("data").notNullable();

        table.primary(["tenant", "id"]);
        uniqueColumns.forEach(column => table.unique(["tenant", column]));
    }
}
