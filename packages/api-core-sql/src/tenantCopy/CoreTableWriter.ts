import type { Knex } from "knex";
import { RefusedRecord } from "@webiny/api-core/domain/tenancy/RefusedRecord.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import type { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import type { CopiedRecords } from "./abstractions.js";
import { PgTenantDataWriter } from "./PgTenantDataWriter.js";
import type { ReadContentsOptions } from "./PgTenantDataWriter.js";
import type { StoreMode } from "./PgTenantDataWriter.js";
import type { CoreRecord } from "~/CoreTable.js";
import type { CoreRow } from "~/CoreTable.js";
import type { CoreTable } from "~/CoreTable.js";
import type { KnexClient } from "~/feature/KnexClient/index.js";

const INSERT_BATCH = 100;

/* Writes the copied records of one core table. A tenant has few of them, so they're deleted at once. */
export abstract class CoreTableWriter<
    TRecord extends CoreRecord
> extends PgTenantDataWriter<TRecord> {
    protected constructor(
        private readonly table: CoreTable<TRecord, any>,
        private readonly scopeTenant: ScopeTenant.Interface,
        knex: KnexClient.Interface,
        copied: CopiedRecords.Interface
    ) {
        super(knex, copied);
    }

    protected override ensureTables(): Promise<void> {
        return this.table.ensure();
    }

    protected override async clearPart(): Promise<boolean> {
        await this.queryOwn().delete();
        return false;
    }

    protected override async count(): Promise<number> {
        const [{ count }] = await this.queryOwn().count({ count: "*" });
        return Number(count);
    }

    protected override async prepare(): Promise<void> {}

    protected override toContent(record: TRecord): unknown {
        return this.parseRow(this.toRow(record));
    }

    protected override async readContents(
        keys: string[],
        { db, lock }: ReadContentsOptions
    ): Promise<Map<string, unknown>> {
        const query = this.queryOwn(db).whereIn("id", keys).orderBy("id");
        if (lock) {
            query.forUpdate();
        }
        const rows: CoreRow[] = await query;
        return new Map(rows.map(row => [row.id, this.parseRow(row)]));
    }

    protected override async store(
        trx: Knex.Transaction,
        records: TRecord[],
        _prepared: void,
        mode: StoreMode
    ): Promise<void> {
        const rows = records.map(record => this.toRow(record));
        await this.freeUniqueValues(trx, rows);
        for (let start = 0; start < rows.length; start += INSERT_BATCH) {
            const batch = rows.slice(start, start + INSERT_BATCH);
            const insert = this.table.query(trx).insert(batch);
            await (mode === "add" ? insert : insert.onConflict(["tenant", "id"]).merge());
        }
    }

    protected override async delete(trx: Knex.Transaction, keys: string[]): Promise<void> {
        if (keys.length > 0) {
            await this.queryOwn(trx).whereIn("id", keys).delete();
        }
    }

    protected override async findTaken(
        trx: Knex.Transaction,
        records: TenantDataRecord<TRecord>[],
        replacedKeys: Set<string>
    ): Promise<RefusedRecord[]> {
        const rows = records.map(({ data }) => this.toRow(data));
        const refused: RefusedRecord[] = [];
        for (const field of this.table.uniqueColumns) {
            const values = rows.map(row => row[field]).filter(value => value !== undefined);
            const holders: Record<string, string>[] = await this.queryOwn(trx)
                .whereIn(field, values)
                .select("id", field);
            const taken = new Set(
                holders.filter(({ id }) => !replacedKeys.has(id)).map(holder => holder[field])
            );
            for (const row of rows.filter(row => taken.has(row[field]))) {
                refused.push(RefusedRecord.taken(row.id, field));
            }
        }
        return refused;
    }

    /*
     * The records that are updated may swap their values among each other. Postgres checks every row by
     * itself, so they first get values that nothing else has.
     */
    private async freeUniqueValues(trx: Knex.Transaction, rows: CoreRow[]): Promise<void> {
        const placeholders = this.table.uniqueColumns.map(column => {
            return [column, trx.raw("'moving:' || ??", ["id"])];
        });
        if (rows.length > 0) {
            await this.queryOwn(trx)
                .whereIn(
                    "id",
                    rows.map(row => row.id)
                )
                .update(Object.fromEntries(placeholders));
        }
    }

    private queryOwn(db?: Knex) {
        return this.table.query(db).where("tenant", this.scopeTenant.getId());
    }

    private toRow(record: TRecord) {
        return this.table.toRow({ ...record, tenant: this.scopeTenant.getId() });
    }

    private parseRow(row: CoreRow): unknown {
        return { ...row, data: JSON.parse(row.data) };
    }
}
