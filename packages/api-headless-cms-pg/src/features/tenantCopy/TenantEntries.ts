import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { KnexClient } from "@webiny/api-core-sql";
import { IndexOrderedQuery } from "@webiny/api-core-sql/query/IndexOrderedQuery.js";
import { TenantEntries } from "./abstractions.js";
import { EntryCursor } from "~/domain/EntryCursor.js";
import type { IEntryRow } from "~/domain/EntryRow.js";
import { PgSchema } from "~/features/schema/abstractions.js";
import { SqlFragment } from "~/features/search/SqlFragment.js";

class PgTenantEntriesImpl implements TenantEntries.Interface {
    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly schema: PgSchema.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async listCursors(after: EntryCursor | null, limit: number): Promise<EntryCursor[]> {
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
        return rows.map(row => EntryCursor.create(row.model_id, row.entry_id));
    }

    /*
     * When a revision expires is only in its `data`, which can be large: the search for a live one ends
     * at the first.
     */
    public async countRevisions({
        after,
        limit,
        now
    }: TenantEntries.CountParams): Promise<TenantEntries.CountResult> {
        const cursors = await this.listCursors(after ? EntryCursor.parse(after) : null, limit);
        const { entries } = this.schema.getTables();
        const tenant = this.scopeTenant.getId();
        const modelIds = SqlFragment.textArray(cursors.map(cursor => cursor.modelId));
        const entryIds = SqlFragment.textArray(cursors.map(cursor => cursor.entryId));
        /*
         * Looks up entry by entry in the (tenant, model_id, entry_id, version) index. With a plain
         * `(model_id, entry_id) IN (...)`, Postgres can read all rows of a tenant that its statistics
         * don't know yet. `OFFSET 0` keeps the lookup as is.
         */
        const query = new SqlFragment(
            `SELECT listed.model_id, count(*) AS count
             FROM unnest(${modelIds.sql}, ${entryIds.sql}) AS listed (model_id, entry_id)
             CROSS JOIN LATERAL (
                 SELECT 1 FROM "${entries}"
                 WHERE tenant = ? AND model_id = listed.model_id AND entry_id = listed.entry_id
                 AND CASE WHEN jsonb_typeof(data->'expiresAt') = 'number'
                     THEN (data->>'expiresAt')::numeric > ? ELSE true END
                 ORDER BY version DESC LIMIT 1
             ) live
             CROSS JOIN LATERAL (
                 SELECT 1 FROM "${entries}"
                 WHERE tenant = ? AND model_id = listed.model_id AND entry_id = listed.entry_id
                 ORDER BY version OFFSET 0
             ) revisions
             GROUP BY listed.model_id`,
            [...modelIds.bindings, ...entryIds.bindings, tenant, now.getTime() / 1000, tenant]
        );
        const result = await this.knex.client.raw<{ rows: { model_id: string; count: string }[] }>(
            query.sql,
            query.rawBindings()
        );
        return {
            counts: Object.fromEntries(result.rows.map(row => [row.model_id, Number(row.count)])),
            next: cursors.length < limit ? null : cursors[cursors.length - 1].toString()
        };
    }
}

export const PgTenantEntries = TenantEntries.createImplementation({
    implementation: PgTenantEntriesImpl,
    dependencies: [KnexClient, PgSchema, ScopeTenant]
});
