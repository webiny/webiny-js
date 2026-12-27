import type { Knex } from "knex";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { KnexClient } from "@webiny/api-core-sql";
import { CMS_ENTRIES } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { StoredEntry } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { StoredEntryData } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { ModelsFetcher } from "@webiny/api-headless-cms/features/contentModel/shared/abstractions.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { EntryRow } from "~/domain/EntryRow.js";
import { PgSchema } from "~/features/schema/abstractions.js";
import { BoundedDelete } from "~/features/schema/BoundedDelete.js";
import { ScopeRegistry } from "~/features/scopes/abstractions.js";
import { SearchIndexer } from "~/features/search/abstractions.js";
import { SqlFragment } from "~/features/search/SqlFragment.js";

const INSERT_BATCH = 100;
/* Rows per table: a call takes seconds at most, also when they're large. */
const CLEAR_BATCH = 2000;

class PgEntriesWriterImpl implements TenantDataWriter.Interface<StoredEntryData> {
    public readonly kind = CMS_ENTRIES;

    /*
     * Models whose scope this writer has read again. Another process may have cleared a scope after
     * this one cached it, but not while this one writes.
     */
    private readonly refreshedModels = new Set<string>();

    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly schema: PgSchema.Interface,
        private readonly scopes: ScopeRegistry.Interface,
        private readonly indexer: SearchIndexer.Interface,
        private readonly modelsFetcher: ModelsFetcher.Interface,
        private readonly scopeTenant: ScopeTenant.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async clear(): Promise<TenantDataWriter.ClearResult> {
        this.refreshedModels.clear();
        const { hasMore } = await this.scopes.clearPart(CLEAR_BATCH);
        if (hasMore) {
            return { hasMore };
        }
        const { entries } = this.schema.getTables();
        const rows = new SqlFragment(
            `SELECT ctid FROM "${entries}" WHERE tenant = ? ORDER BY model_id, id`,
            [this.scopeTenant.getId()]
        );
        const rowDelete = new BoundedDelete(this.knex.client, CLEAR_BATCH);
        return { hasMore: await rowDelete.deletePart(entries, rows) };
    }

    public async write(records: TenantDataWriter.Record<StoredEntryData>[]): Promise<void> {
        const entriesByModel = new Map<string, StoredEntryData[]>();
        for (const { data } of records) {
            const entries = entriesByModel.get(data.modelId) ?? [];
            entries.push(data);
            entriesByModel.set(data.modelId, entries);
        }

        // Before the transaction, because they can need a connection of their own.
        await this.schema.ensure();
        const models = await this.getModels();

        await this.knex.client.transaction(async trx => {
            await this.replaceRows(
                trx,
                records.map(record => record.data)
            );
            for (const [modelId, entries] of entriesByModel) {
                await this.buildSearchRows(trx, modelId, entries, models.get(modelId));
            }
        });
    }

    public async count(): Promise<Record<string, number>> {
        await this.schema.ensure();
        const { entries } = this.schema.getTables();
        const rows: { model_id: string; count: string }[] = await this.knex
            .client(entries)
            .select("model_id")
            .count({ count: "*" })
            .where("tenant", this.scopeTenant.getId())
            .groupBy("model_id");
        return Object.fromEntries(rows.map(row => [row.model_id, Number(row.count)]));
    }

    private async getModels(): Promise<Map<string, CmsModel>> {
        const result = await this.modelsFetcher.fetchAll();
        if (result.isFail()) {
            throw result.error;
        }
        return new Map(result.value.map(model => [model.modelId, model]));
    }

    private async replaceRows(trx: Knex.Transaction, entries: StoredEntryData[]): Promise<void> {
        const tenant = this.scopeTenant.getId();
        const { entries: table } = this.schema.getTables();
        await this.deleteRows(trx, entries);

        const revisions = entries.flatMap(data => StoredEntry.from(data).toRevisions());
        for (let start = 0; start < revisions.length; start += INSERT_BATCH) {
            const rows = revisions.slice(start, start + INSERT_BATCH).map(revision => {
                const row = EntryRow.fromStored(revision, tenant);
                const storable = row.withStorableText();
                if (storable !== row) {
                    this.logger.warn(
                        `Copied revision "${revision.id}" of model "${revision.modelId}" without the characters that Postgres can't store.`
                    );
                }
                return storable.toColumns();
            });
            await trx(table).insert(rows);
        }
    }

    /*
     * Looks up entry by entry in the (tenant, model_id, entry_id, version) index. With a plain
     * `(model_id, entry_id) IN (...)`, Postgres reads all rows of a tenant that its statistics don't
     * know yet, and a tenant that is being copied is such a tenant. `OFFSET 0` keeps the lookup as is.
     */
    private async deleteRows(trx: Knex.Transaction, entries: StoredEntryData[]): Promise<void> {
        const { entries: table } = this.schema.getTables();
        const modelIds = SqlFragment.textArray(entries.map(entry => entry.modelId));
        const entryIds = SqlFragment.textArray(entries.map(entry => entry.entryId));
        const rows = new SqlFragment(
            `SELECT found.ctid
             FROM unnest(${modelIds.sql}, ${entryIds.sql}) AS copied (model_id, entry_id)
             CROSS JOIN LATERAL (
                 SELECT ctid FROM "${table}"
                 WHERE tenant = ? AND model_id = copied.model_id AND entry_id = copied.entry_id
                 ORDER BY version OFFSET 0
             ) found`,
            [...modelIds.bindings, ...entryIds.bindings, this.scopeTenant.getId()]
        );
        await trx.raw(
            `DELETE FROM "${table}" WHERE ctid = ANY(ARRAY(${rows.sql}))`,
            rows.rawBindings()
        );
    }

    private async buildSearchRows(
        trx: Knex.Transaction,
        modelId: string,
        entries: StoredEntryData[],
        model: CmsModel | undefined
    ): Promise<void> {
        if (!model) {
            this.logger.warn(
                `Copied ${entries.length} entries of model "${modelId}", which no longer exists. They can't be listed or searched.`
            );
            return;
        }
        if (!this.refreshedModels.has(modelId)) {
            this.scopes.forget(model);
            this.refreshedModels.add(modelId);
        }
        const entryIds = entries.map(entry => entry.entryId);
        await this.indexer.syncSearchRows(trx, model, entryIds);
    }
}

export const PgEntriesWriter = TenantDataWriter.createImplementation({
    implementation: PgEntriesWriterImpl,
    dependencies: [
        KnexClient,
        PgSchema,
        ScopeRegistry,
        SearchIndexer,
        ModelsFetcher,
        ScopeTenant,
        Logger
    ]
});
