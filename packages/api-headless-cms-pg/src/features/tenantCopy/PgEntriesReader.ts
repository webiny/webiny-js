import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantDataPageReader } from "@webiny/api-core/features/tenancy/TenantCopy/TenantDataPageReader.js";
import { KnexClient } from "@webiny/api-core-sql";
import { CMS_ENTRIES } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { StoredEntry } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { StoredEntryData } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { EntryCursor } from "~/domain/EntryCursor.js";
import type { IEntryRow } from "~/domain/EntryRow.js";
import { PgSchema } from "~/features/schema/abstractions.js";
import { IndexOrderedQuery } from "~/features/schema/IndexOrderedQuery.js";
import { SqlFragment } from "~/features/search/SqlFragment.js";

type EntryRevisionRow = Pick<
    IEntryRow,
    "model_id" | "entry_id" | "is_latest" | "is_published" | "data"
>;

class PgEntriesReaderImpl implements TenantDataReader.Interface<StoredEntryData> {
    public readonly kind = CMS_ENTRIES;

    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly schema: PgSchema.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async read({
        after,
        limit,
        maxBytes
    }: TenantDataReader.Params): Promise<TenantDataReader.Page<StoredEntryData>> {
        await this.schema.ensure();
        const cursors = await this.listCursors(after ? EntryCursor.parse(after) : null, limit);
        const now = new Date();
        const pageReader = new TenantDataPageReader(cursors => {
            return this.readEntries(cursors.map(EntryCursor.parse), now);
        });
        return pageReader.read({
            cursors: cursors.map(cursor => cursor.toString()),
            isLastPage: cursors.length < limit,
            maxBytes
        });
    }

    private async listCursors(after: EntryCursor | null, limit: number): Promise<EntryCursor[]> {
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
     * With every revision, in the cursors' order. Looks up entry by entry in the (tenant, model_id,
     * entry_id, version) index. With a plain `(model_id, entry_id) IN (...)`, Postgres can read all
     * rows of a tenant that its statistics don't know yet, for example one that was just moved here.
     * `OFFSET 0` keeps the lookup as is.
     */
    private async readEntries(
        cursors: EntryCursor[],
        now: Date
    ): Promise<TenantDataRecord<StoredEntryData>[]> {
        const { entries: table } = this.schema.getTables();
        const modelIds = SqlFragment.textArray(cursors.map(cursor => cursor.modelId));
        const entryIds = SqlFragment.textArray(cursors.map(cursor => cursor.entryId));
        const query = new SqlFragment(
            `SELECT found.*
             FROM unnest(${modelIds.sql}, ${entryIds.sql}) AS listed (model_id, entry_id)
             CROSS JOIN LATERAL (
                 SELECT model_id, entry_id, version, is_latest, is_published, data FROM "${table}"
                 WHERE tenant = ? AND model_id = listed.model_id AND entry_id = listed.entry_id
                 ORDER BY version OFFSET 0
             ) found
             ORDER BY found.model_id, found.entry_id, found.version`,
            [...modelIds.bindings, ...entryIds.bindings, this.scopeTenant.getId()]
        );
        const result = await this.knex.client.raw<{ rows: EntryRevisionRow[] }>(
            query.sql,
            query.rawBindings()
        );
        const rows = result.rows;

        const entries = new Map<string, StoredEntryData>();
        for (const row of rows) {
            const cursor = EntryCursor.create(row.model_id, row.entry_id).toString();
            const entry = entries.get(cursor) ?? {
                modelId: row.model_id,
                entryId: row.entry_id,
                revisions: []
            };
            entry.revisions.push({
                isLatest: row.is_latest,
                isPublished: row.is_published,
                data: row.data
            });
            entries.set(cursor, entry);
        }
        return Array.from(entries, ([cursor, entry]) => {
            return StoredEntry.from(entry).toRecord(cursor, now);
        });
    }
}

export const PgEntriesReader = TenantDataReader.createImplementation({
    implementation: PgEntriesReaderImpl,
    dependencies: [KnexClient, PgSchema, ScopeTenant]
});
