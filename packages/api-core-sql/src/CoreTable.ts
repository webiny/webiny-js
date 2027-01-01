import type { Knex } from "knex";
import { SqlTable } from "./SqlTable.js";
import type { SqlTableParams } from "./SqlTable.js";

export interface CoreRow {
    id: string;
    tenant: string;
    data: string;
}

export interface CoreRecord {
    id: string;
    tenant: string;
}

interface CoreTableParams extends SqlTableParams {
    uniqueColumns: string[];
}

/* A table with a tenant's records of one kind, whole in `data`. The other columns are for lookups. */
export abstract class CoreTable<
    TRecord extends CoreRecord,
    TRow extends CoreRow
> extends SqlTable<TRow> {
    /* No two records of a tenant can share a value in one of them. */
    public readonly uniqueColumns: string[];

    protected constructor({ uniqueColumns, ...params }: CoreTableParams) {
        super(params);
        this.uniqueColumns = uniqueColumns;
    }

    public abstract toRow(record: TRecord): TRow;

    public toRecord<T extends TRecord = TRecord>(row: Pick<TRow, "data">): T {
        return JSON.parse(row.data) as T;
    }

    protected static defineColumns(table: Knex.CreateTableBuilder, uniqueColumns: string[]): void {
        table.text("id").notNullable();
        table.text("tenant").notNullable();
        uniqueColumns.forEach(column => table.text(column).notNullable());
        table.text("data").notNullable();

        table.primary(["tenant", "id"]);
        uniqueColumns.forEach(column => table.unique(["tenant", column]));
    }
}
