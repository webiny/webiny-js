import type { Knex } from "knex";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { KnexClient } from "@webiny/api-core-sql";
import { IndexOrderedQuery } from "@webiny/api-core-sql/query/IndexOrderedQuery.js";
import { EntryKey } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { TenantEntries } from "./abstractions.js";
import { EntryRow } from "~/domain/EntryRow.js";
import type { IEntryRow } from "~/domain/EntryRow.js";
import { PgSchema } from "~/features/schema/abstractions.js";
import { SqlFragment } from "~/features/search/SqlFragment.js";

class PgTenantEntriesImpl implements TenantEntries.Interface {
    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly schema: PgSchema.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async listKeys(after: EntryKey | null, limit: number): Promise<EntryKey[]> {
        const { entries } = this.schema.getTables();
        const rows = await new IndexOrderedQuery(this.knex.client).run(async trx => {
            const query = trx<IEntryRow>(entries)
                .distinct("model_id", "entry_id")
                .where({ tenant: this.scopeTenant.getId() })
                .orderBy(["model_id", "entry_id"])
                .limit(limit);
            if (after) {
                query.whereRaw("(model_id, entry_id) > (?, ?)", [after.modelId, after.entryId]);
            }
            const found: Pick<IEntryRow, "model_id" | "entry_id">[] = await query;
            return found;
        });
        return rows.map(row => EntryKey.create(row.model_id, row.entry_id));
    }

    /*
     * Looks up entry by entry in the (tenant, model_id, entry_id, version) index. With a plain
     * `(model_id, entry_id) IN (...)`, Postgres can read all rows of a tenant that its statistics don't
     * know yet, for example one that was just moved here. `OFFSET 0` keeps the lookup as is.
     */
    public async readRows(
        keys: EntryKey[],
        { db = this.knex.client, lock = false }: TenantEntries.ReadRowsOptions = {}
    ): Promise<IEntryRow[]> {
        const { entries } = this.schema.getTables();
        const modelIds = SqlFragment.textArray(keys.map(key => key.modelId));
        const entryIds = SqlFragment.textArray(keys.map(key => key.entryId));
        const query = new SqlFragment(
            `SELECT found.*
             FROM unnest(${modelIds.sql}, ${entryIds.sql}) AS listed (model_id, entry_id)
             CROSS JOIN LATERAL (
                 SELECT ${EntryRow.COLUMNS.join(", ")} FROM "${entries}"
                 WHERE tenant = ? AND model_id = listed.model_id AND entry_id = listed.entry_id
                 ORDER BY version OFFSET 0 ${lock ? "FOR UPDATE" : ""}
             ) found
             ORDER BY found.model_id, found.entry_id, found.version`,
            [...modelIds.bindings, ...entryIds.bindings, this.scopeTenant.getId()]
        );
        const result = await db.raw<{ rows: IEntryRow[] }>(query.sql, query.rawBindings());
        return result.rows;
    }

    public async pickExisting(keys: EntryKey[], db: Knex): Promise<string[]> {
        const { entries } = this.schema.getTables();
        const modelIds = SqlFragment.textArray(keys.map(key => key.modelId));
        const entryIds = SqlFragment.textArray(keys.map(key => key.entryId));
        const query = new SqlFragment(
            `SELECT listed.model_id, listed.entry_id
             FROM unnest(${modelIds.sql}, ${entryIds.sql}) AS listed (model_id, entry_id)
             CROSS JOIN LATERAL (
                 SELECT 1 FROM "${entries}"
                 WHERE tenant = ? AND model_id = listed.model_id AND entry_id = listed.entry_id
                 LIMIT 1
             ) found`,
            [...modelIds.bindings, ...entryIds.bindings, this.scopeTenant.getId()]
        );
        const result = await db.raw<{ rows: Pick<IEntryRow, "model_id" | "entry_id">[] }>(
            query.sql,
            query.rawBindings()
        );
        return result.rows.map(row => EntryKey.create(row.model_id, row.entry_id).toString());
    }

    public async count(): Promise<number> {
        const { entries } = this.schema.getTables();
        const result = await this.knex.client.raw<{ rows: { count: string }[] }>(
            `SELECT count(*) AS count FROM (
                 SELECT DISTINCT model_id, entry_id FROM "${entries}" WHERE tenant = ?
             ) entries`,
            [this.scopeTenant.getId()]
        );
        return Number(result.rows[0].count);
    }
}

export const PgTenantEntries = TenantEntries.createImplementation({
    implementation: PgTenantEntriesImpl,
    dependencies: [KnexClient, PgSchema, ScopeTenant]
});
