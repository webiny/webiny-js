import type { Knex } from "knex";
import type { CopiedRecord } from "@webiny/api-core/domain/tenancy/CopiedRecord.js";
import type { TenantDataKind } from "@webiny/api-core/domain/tenancy/TenantDataKind.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantCopyNotCurrentError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CopiedRecords as Abstraction } from "./abstractions.js";
import { CoreTables } from "./abstractions.js";
import type { ICopiedRecordRow } from "./CopiedRecordsTable.js";
import { KnexClient } from "~/feature/KnexClient/index.js";
import { IndexOrderedQuery } from "~/query/IndexOrderedQuery.js";
import { PgTextArray } from "~/query/PgTextArray.js";

const INSERT_BATCH = 200;

class PgCopiedRecordsImpl implements Abstraction.Interface {
    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly tables: CoreTables.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async ensureTables(): Promise<void> {
        await this.tables.tenantCopies.ensure();
        await this.tables.copiedRecords.ensure();
    }

    public async assertCopy(trx: Knex.Transaction, copyId: string): Promise<void> {
        const tenant = this.scopeTenant.getId();
        const copy = await this.tables.tenantCopies.query(trx).where({ tenant }).forShare().first();
        if (copy?.copyId !== copyId) {
            throw new TenantCopyNotCurrentError(tenant, copyId);
        }
    }

    public async find(kind: TenantDataKind, keys: string[]): Promise<Map<string, CopiedRecord>> {
        const { copiedRecords: table } = this.tables;
        const lookup = this.lookUp("*", kind, keys);
        const { rows } = await this.knex.client.raw<{ rows: ICopiedRecordRow[] }>(
            lookup.sql,
            lookup.bindings
        );
        return new Map(rows.map(row => [row.key, table.toRecord(row)]));
    }

    public async save(
        trx: Knex.Transaction,
        kind: TenantDataKind,
        records: CopiedRecord[]
    ): Promise<void> {
        const { copiedRecords: table } = this.tables;
        const rows = records.map(record => table.toRow(this.scopeTenant.getId(), kind.id, record));
        for (let start = 0; start < rows.length; start += INSERT_BATCH) {
            await table
                .query(trx)
                .insert(rows.slice(start, start + INSERT_BATCH))
                .onConflict(["tenant", "kind", "key"])
                .merge();
        }
    }

    public async markSeen(
        trx: Knex.Transaction,
        kind: TenantDataKind,
        keys: string[],
        round: number
    ): Promise<void> {
        if (keys.length === 0) {
            return;
        }
        const lookup = this.lookUp("ctid", kind, keys);
        await trx.raw(`UPDATE ?? SET "seenIn" = ? WHERE ctid = ANY(ARRAY(${lookup.sql}))`, [
            this.tables.copiedRecords.name,
            round,
            ...lookup.bindings
        ]);
    }

    public async listWritten(
        kind: TenantDataKind,
        params: Abstraction.ListParams
    ): Promise<CopiedRecord[]> {
        const rows = await this.listRows(kind, params, query => query.whereNotNull("target"));
        return rows.map(row => this.tables.copiedRecords.toRecord(row));
    }

    public async countWritten(kind: TenantDataKind): Promise<number> {
        const [{ count }] = await this.tables.copiedRecords
            .query()
            .where({ tenant: this.scopeTenant.getId(), kind: kind.id })
            .whereNotNull("target")
            .count({ count: "*" });
        return Number(count);
    }

    public async listUnseen(
        kind: TenantDataKind,
        { round, ...params }: Abstraction.ListInRoundParams
    ): Promise<string[]> {
        const rows = await this.listRows(kind, params, query => {
            return query.whereNotNull("source").where("seenIn", "<", round);
        });
        return rows.map(row => row.key);
    }

    public async listCarriedOver(
        kind: TenantDataKind,
        { round, ...params }: Abstraction.ListInRoundParams
    ): Promise<CopiedRecord[]> {
        const rows = await this.listRows(kind, params, query => {
            return query
                .where({ changedIn: round })
                .whereIn("change", ["added", "changed", "deleted"]);
        });
        return rows.map(row => this.tables.copiedRecords.toRecord(row));
    }

    private listRows(
        kind: TenantDataKind,
        { after, limit }: Abstraction.ListParams,
        narrow: (query: Knex.QueryBuilder<ICopiedRecordRow>) => Knex.QueryBuilder<ICopiedRecordRow>
    ): Promise<ICopiedRecordRow[]> {
        return new IndexOrderedQuery(this.knex.client).run(async trx => {
            const query = this.tables.copiedRecords
                .query(trx)
                .where({ tenant: this.scopeTenant.getId(), kind: kind.id });
            if (after !== null) {
                query.where("key", ">", after);
            }
            const rows: ICopiedRecordRow[] = await narrow(query).orderBy("key").limit(limit);
            return rows;
        });
    }

    /*
     * Key by key in the primary key's index. With a plain `key IN (...)`, Postgres can read all rows of
     * a tenant that its statistics don't know yet. `OFFSET 0` keeps the lookup as is.
     */
    private lookUp(column: "*" | "ctid", kind: TenantDataKind, keys: string[]) {
        return {
            sql: `SELECT found.${column} FROM unnest(?::text[]) AS asked (key)
                 CROSS JOIN LATERAL (
                     SELECT ${column} FROM ?? WHERE tenant = ? AND kind = ? AND key = asked.key OFFSET 0
                 ) found`,
            bindings: [
                PgTextArray.of(keys),
                this.tables.copiedRecords.name,
                this.scopeTenant.getId(),
                kind.id
            ]
        };
    }
}

export const PgCopiedRecords = Abstraction.createImplementation({
    implementation: PgCopiedRecordsImpl,
    dependencies: [KnexClient, CoreTables, ScopeTenant]
});
