import type { Knex } from "knex";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ScopeRegistry as ScopeRegistryTypes } from "~/features/scopes/abstractions.js";
import { StorageTransformRegistry } from "@webiny/api-headless-cms/exports/api/cms/storage.js";
import { CmsStorageModelProvider } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { createStorageTransformCallable } from "@webiny/api-headless-cms-storage";
import { SearchIndexer as Abstraction } from "./abstractions.js";
import type { IReindexEntriesParams, IReindexEntriesResult } from "./abstractions.js";
import { KnexClient } from "@webiny/api-core-sql";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { PgSchema } from "~/features/schema/abstractions.js";
import { ScopeRegistry } from "~/features/scopes/abstractions.js";
import { buildSearchRow } from "./buildSearchRow.js";
import { SqlFragment } from "./SqlFragment.js";
import { EntryRow } from "~/domain/EntryRow.js";
import type { IEntryRow } from "~/domain/EntryRow.js";
import { buildTsvector } from "./lexemes.js";
import { getView } from "./views.js";
import { VIEWS } from "./views.js";
import { MODE_LOCK_SHARED_SQL, writesIx } from "~/features/indexMode/indexMode.js";

const INSERT_BATCH = 200;

type EntryRevisionRow = Pick<
    IEntryRow,
    "entry_id" | "version" | "is_latest" | "is_published" | "data"
>;

class SearchIndexerImpl implements Abstraction.Interface {
    public constructor(
        private readonly schema: PgSchema.Interface,
        private readonly scopes: ScopeRegistry.Interface,
        private readonly storageTransformRegistry: StorageTransformRegistry.Interface,
        private readonly storageModelProvider: CmsStorageModelProvider.Interface,
        private readonly knex: KnexClient.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public syncEntries(db: Knex.Transaction, model: CmsModel, entryIds: string[]): Promise<void> {
        return this.syncSearchRows(db, model, entryIds);
    }

    public syncCaughtUpEntries(
        db: Knex.Transaction,
        model: CmsModel,
        { entryIds }: Abstraction.CaughtUpEntries
    ): Promise<void> {
        return this.syncSearchRows(db, model, entryIds);
    }

    public async syncSearchRows(
        db: Knex.Transaction,
        model: CmsModel,
        entryIds: string[]
    ): Promise<void> {
        const tenant = this.scopeTenant.getId();
        // Only these entries' rows: a model change never rebuilds other rows inside a write
        // (ModelStorageSync does that in the background). These rows get their final shape.
        const scope = await this.scopes.get(model, db);
        return this.rebuild(db, tenant, model, scope, entryIds);
    }

    public async reindexEntries(
        model: CmsModel,
        params: IReindexEntriesParams
    ): Promise<IReindexEntriesResult> {
        const { after, limit } = params;
        const tenant = this.scopeTenant.getId();
        // Before the transaction, as the write operations do: it may need a connection of its own.
        await this.schema.ensure();
        const { entries } = this.schema.getTables();
        return this.knex.client.transaction(async trx => {
            // Entry ids in order, through the (tenant, model_id, entry_id, version) index.
            const query = trx(entries)
                .distinct("entry_id")
                .where({ tenant, model_id: model.modelId })
                .orderBy("entry_id")
                .limit(limit);
            if (after !== null) {
                query.andWhere("entry_id", ">", after);
            }
            const entryIds: string[] = (await query).map(row => row.entry_id);
            if (entryIds.length > 0) {
                const scope = await this.scopes.get(model, trx);
                await this.rebuild(trx, tenant, model, scope, entryIds);
            }
            return {
                indexed: entryIds.length,
                cursor: entryIds.length === limit ? entryIds[entryIds.length - 1] : null
            };
        });
    }

    private async rebuild(
        db: Knex.Transaction,
        /* The scope's tenant (`ScopeTenant`). */
        tenant: string,
        model: CmsModel,
        scope: ScopeRegistryTypes.Scope,
        entryIds: string[]
    ): Promise<void> {
        const { search, scopes } = this.schema.getTables();
        // Read the mode under the shared mode lock: a mode change waits for this write to commit,
        // so its batch flagging sees these rows, and writes after the change see the new mode.
        await db.raw(MODE_LOCK_SHARED_SQL, [scopes, scope.scopeId]);
        const modeResult = await db.raw(`SELECT index_mode FROM "${scopes}" WHERE scope_id = ?`, [
            scope.scopeId
        ]);
        const ix = writesIx(modeResult.rows[0].index_mode);

        const allRows = await this.getEntryRows(db, tenant, model, entryIds);
        // One row per entry and flag. Storage-level callers can flag several revisions as latest;
        // the highest version wins, which is what the read paths return too.
        const pick = new Map<string, EntryRevisionRow>();
        for (const row of allRows) {
            for (const flag of ["is_latest", "is_published"] as const) {
                if (!row[flag]) {
                    continue;
                }
                const key = `${row.entry_id}:${flag}`;
                const current = pick.get(key);
                if (!current || current.version < row.version) {
                    pick.set(key, row);
                }
            }
        }
        await this.deleteSearchRows(db, scope.scopeId, entryIds);

        // Index what the API sees, not what is stored: long-text is compressed in storage, dates are strings.
        const storageModel = this.storageModelProvider.getModel(model);
        const fromStorage = createStorageTransformCallable(
            this.storageTransformRegistry,
            storageModel
        );

        const inserts: Record<string, unknown>[] = [];
        for (const [key, row] of pick) {
            const entry = EntryRow.toEntry(row, storageModel);
            for (const field of storageModel.fields) {
                entry.values[field.fieldId] = await fromStorage(field, entry.values[field.fieldId]);
            }
            const deleted = row.data.wbyDeleted === true;
            const views = [getView(key.endsWith(":is_published"), deleted)];
            for (const view of views) {
                const { columns, fullText } = buildSearchRow(scope, view, entry);
                columns.ix = ix;
                columns.tsv = db.raw("?::tsvector", [buildTsvector(scope.scopeId, fullText)]);
                inserts.push(columns);
            }
        }

        for (let i = 0; i < inserts.length; i += INSERT_BATCH) {
            await db(search).insert(inserts.slice(i, i + INSERT_BATCH));
        }
    }

    /*
     * The entries' latest and published revisions. Looked up entry by entry in the (tenant, model_id,
     * entry_id, version) index. With a plain `entry_id = ANY(...)`, Postgres reads all rows of a model
     * that its statistics don't know yet, for every batch of a reindex or a copy. `OFFSET 0` keeps the
     * lookup as is. The ids are one array parameter: one per id is slow for a large batch (a folder
     * subtree, say) and fails past Postgres's 65,535 parameters.
     */
    private async getEntryRows(
        db: Knex.Transaction,
        tenant: string,
        model: CmsModel,
        entryIds: string[]
    ): Promise<EntryRevisionRow[]> {
        const { entries } = this.schema.getTables();
        const ids = SqlFragment.textArray(entryIds);
        const result = await db.raw(
            `SELECT found.*
             FROM unnest(${ids.sql}) AS synced (entry_id)
             CROSS JOIN LATERAL (
                 SELECT entry_id, version, is_latest, is_published, data FROM "${entries}"
                 WHERE tenant = ? AND model_id = ? AND entry_id = synced.entry_id
                   AND (is_latest OR is_published)
                 ORDER BY version OFFSET 0
             ) found`,
            ids.rawBindings(tenant, model.modelId)
        );
        return result.rows;
    }

    /*
     * Joins on the whole primary key (scope_id, view, entry_id). With `scope_id = ?` in the condition,
     * Postgres can read all rows of the scope instead, also when the views are listed: `OFFSET 0` hides
     * the scope id from it. `(SELECT ...)` hides the number of ids: for a long list it would rather
     * read the whole table. Not by `ctid`: the background sync can update a row meanwhile, and a delete
     * by `ctid` would miss it.
     */
    private async deleteSearchRows(
        db: Knex.Transaction,
        scopeId: number,
        entryIds: string[]
    ): Promise<void> {
        const { search } = this.schema.getTables();
        const ids = SqlFragment.textArray(entryIds);
        await db.raw(
            `DELETE FROM "${search}" s
             USING (
                 SELECT ?::int AS scope_id, views.view, synced.entry_id
                 FROM unnest((SELECT ${ids.sql})) AS synced (entry_id)
                 CROSS JOIN unnest(ARRAY[${VIEWS.join(", ")}]::smallint[]) AS views (view)
                 OFFSET 0
             ) k
             WHERE s.scope_id = k.scope_id AND s.view = k.view AND s.entry_id = k.entry_id`,
            [scopeId, ...ids.rawBindings()]
        );
    }
}

export const SearchIndexerImplementation = Abstraction.createImplementation({
    implementation: SearchIndexerImpl,
    dependencies: [
        PgSchema,
        ScopeRegistry,
        StorageTransformRegistry,
        CmsStorageModelProvider,
        KnexClient,
        ScopeTenant
    ]
});
