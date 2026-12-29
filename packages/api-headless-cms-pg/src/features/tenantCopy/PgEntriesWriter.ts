import type { Knex } from "knex";
import type { CopiedRecord } from "@webiny/api-core/domain/tenancy/CopiedRecord.js";
import { RefusedRecord } from "@webiny/api-core/domain/tenancy/RefusedRecord.js";
import type { TenantDataRecord } from "@webiny/api-core/domain/tenancy/TenantDataRecord.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataWriter } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { CopiedRecords } from "@webiny/api-core-sql";
import { KnexClient } from "@webiny/api-core-sql";
import { PgTenantDataWriter } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { Orphan } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { PrepareOptions } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { ReadContentsOptions } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { RecordUse } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { StoreMode } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import type { WrittenChanges } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import { CMS_ENTRIES } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { CMS_MODELS } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { EntryKey } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { StoredEntry } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { StoredEntryData } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { ModelCache } from "@webiny/api-headless-cms/features/contentModel/shared/abstractions.js";
import { ModelsFetcher } from "@webiny/api-headless-cms/features/contentModel/shared/abstractions.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import { EntryRow } from "~/domain/EntryRow.js";
import type { IEntryRow } from "~/domain/EntryRow.js";
import { PgSchema } from "~/features/schema/abstractions.js";
import { BoundedDelete } from "~/features/schema/BoundedDelete.js";
import { ScopeRegistry } from "~/features/scopes/abstractions.js";
import { SearchIndexer } from "~/features/search/abstractions.js";
import { SqlFragment } from "~/features/search/SqlFragment.js";
import { EntryContainers } from "./abstractions.js";
import { TenantEntries } from "./abstractions.js";

const INSERT_BATCH = 100;
/* Rows per table: a call takes seconds at most, also when they're large. */
const CLEAR_BATCH = 2000;
/* Entries per part of a follow-up, each one in a transaction of its own. */
const FOLLOW_UP_BATCH = 50;

interface Prepared {
    /* All models that are here, by id. */
    models: Map<string, CmsModel>;
    /* What the move noted about the models that these entries need and that aren't here. */
    absentModels: Map<string, CopiedRecord>;
}

class PgEntriesWriterImpl
    extends PgTenantDataWriter<StoredEntryData, Prepared>
    implements TenantDataWriter.Interface<StoredEntryData>
{
    public override readonly kind = CMS_ENTRIES;
    /* An entry comes with all its revisions, so it can be large. */
    protected override readonly readAtOnce = 5;
    protected override readonly verifyAtOnce = 200;

    /*
     * Models whose scope this writer has read again. Another process may have cleared a scope after
     * this one cached it, but not while this one writes.
     */
    private readonly refreshedModels = new Set<string>();

    public constructor(
        knex: KnexClient.Interface,
        copied: CopiedRecords.Interface,
        private readonly schema: PgSchema.Interface,
        private readonly tenantEntries: TenantEntries.Interface,
        private readonly containers: EntryContainers.Interface[],
        private readonly scopes: ScopeRegistry.Interface,
        private readonly indexer: SearchIndexer.Interface,
        private readonly modelsFetcher: ModelsFetcher.Interface,
        private readonly modelCache: ModelCache.Interface,
        private readonly scopeTenant: ScopeTenant.Interface,
        private readonly logger: Logger.Interface
    ) {
        super(knex, copied);
    }

    public async findNeeded(records: TenantDataRecord<StoredEntryData>[]): Promise<string[]> {
        await this.schema.ensure();
        const entries = records.map(record => record.data);
        const needed = await this.getContainers(entries);
        const missing = await this.withoutExisting([...needed.values()].flat());
        // Two folders that swapped places are only in a loop until the second one arrives.
        const loops = await this.findContainerLoops(entries);
        return [...missing, ...loops.flatMap(loop => loop.keys)];
    }

    public async findDependants(keys: string[]): Promise<string[]> {
        await this.schema.ensure();
        const contained = await Promise.all(
            this.containers.map(containers => containers.listContained(keys))
        );
        return contained.flat();
    }

    /*
     * Only once every container has arrived. Batch by batch, an entry that hasn't been carried over yet
     * would look edited here.
     */
    public async followUp({
        copyId,
        after
    }: TenantDataWriter.FollowUpParams): Promise<TenantDataWriter.FollowUpResult> {
        await this.schema.ensure();
        const keys = await this.listOutdated(after);
        if (keys.length === 0) {
            return { next: null };
        }
        const { models } = await this.prepare([], { isCatchUp: true });
        // One at a time: somebody who saves a container updates what is in it, and holding one entry
        // while waiting for another could end in a deadlock with them.
        for (const key of keys) {
            const { modelId, entryId } = EntryKey.parse(key);
            const model = models.get(modelId);
            await this.rewrite(copyId, key, async trx => {
                for (const containers of this.containers) {
                    await containers.updateOutdated(trx, key);
                }
                if (model) {
                    await this.indexer.syncSearchRows(trx, model, [entryId]);
                }
            });
        }
        return { next: keys.length < FOLLOW_UP_BATCH ? null : keys[keys.length - 1] };
    }

    protected override typeOf(key: string): string {
        return EntryKey.parse(key).modelId;
    }

    protected override ensureTables(): Promise<void> {
        return this.schema.ensure();
    }

    protected override async clearPart(): Promise<boolean> {
        this.refreshedModels.clear();
        const { hasMore } = await this.scopes.clearPart(CLEAR_BATCH);
        if (hasMore) {
            return true;
        }
        const { entries } = this.schema.getTables();
        const rows = new SqlFragment(
            `SELECT ctid FROM "${entries}" WHERE tenant = ? ORDER BY model_id, id`,
            [this.scopeTenant.getId()]
        );
        return new BoundedDelete(this.knex.client, CLEAR_BATCH).deletePart(entries, rows);
    }

    protected override count(): Promise<number> {
        return this.tenantEntries.count();
    }

    /*
     * The models of a tenant that is in use can be edited between two batches. During a copy only the
     * copy changes them, and it clears the cache when it does.
     */
    protected override async prepare(
        entries: StoredEntryData[],
        { isCatchUp }: PrepareOptions
    ): Promise<Prepared> {
        if (isCatchUp) {
            this.modelCache.clear();
        }
        const result = await this.modelsFetcher.fetchAll();
        if (result.isFail()) {
            throw result.error;
        }
        const models = new Map(result.value.map(model => [model.modelId, model]));
        const modelIds = new Set(entries.map(entry => entry.modelId));
        const absentIds = [...modelIds].filter(modelId => !models.has(modelId));
        const absentModels =
            isCatchUp && absentIds.length > 0
                ? await this.copied.find(CMS_MODELS, absentIds)
                : new Map<string, CopiedRecord>();
        return { models, absentModels };
    }

    protected override toContent(entry: StoredEntryData): unknown {
        const rows = this.toRows(entry).map(row => row.withStorableText().toColumns());
        return this.parseRows(rows.sort((a, b) => a.version - b.version));
    }

    protected override async readContents(
        keys: string[],
        options: ReadContentsOptions
    ): Promise<Map<string, unknown>> {
        const rows = await this.tenantEntries.readRows(keys.map(EntryKey.parse), options);
        const entries = new Map<string, IEntryRow[]>();
        for (const row of rows) {
            const key = EntryKey.create(row.model_id, row.entry_id).toString();
            entries.set(key, [...(entries.get(key) ?? []), row]);
        }
        return new Map(Array.from(entries, ([key, rows]) => [key, this.parseRows(rows)]));
    }

    /*
     * An entry that is there is updated with all its revisions, also the ones it didn't have. Nobody
     * else can add one meanwhile, because that changes the latest revision, whose row is locked.
     */
    protected override async store(
        trx: Knex.Transaction,
        entries: StoredEntryData[],
        _prepared: Prepared,
        mode: StoreMode
    ): Promise<void> {
        const { entries: table } = this.schema.getTables();
        await this.deleteOtherRevisions(trx, entries);

        const rows = entries.flatMap(entry => this.toRows(entry));
        for (let start = 0; start < rows.length; start += INSERT_BATCH) {
            const batch = rows.slice(start, start + INSERT_BATCH).map(row => {
                const storable = row.withStorableText();
                if (storable !== row) {
                    this.logger.warn(
                        `Copied revision "${row.id}" of model "${row.modelId}" without the characters that Postgres can't store.`
                    );
                }
                return storable.toColumns();
            });
            const insert = trx(table).insert(batch);
            await (mode === "add"
                ? insert
                : insert.onConflict(["tenant", "model_id", "id"]).merge());
        }
    }

    protected override async delete(trx: Knex.Transaction, keys: string[]): Promise<void> {
        await this.deleteRows(trx, keys.map(EntryKey.parse), "");
    }

    protected override async findUses(
        trx: Knex.Transaction,
        keys: string[],
        batchKeys: string[]
    ): Promise<RecordUse[]> {
        const uses: RecordUse[] = [];
        for (const containers of this.containers) {
            uses.push(...(await containers.findUses(trx, keys, batchKeys)));
        }
        return uses;
    }

    /* An entry whose container was deleted here would be open to everyone. */
    protected override async findOrphans(
        trx: Knex.Transaction,
        records: TenantDataRecord<StoredEntryData>[],
        absentKeys: string[]
    ): Promise<Orphan[]> {
        const needed = await this.getContainers(records.map(record => record.data));
        const known = new Set([...absentKeys, ...records.map(record => record.key)]);
        const others = [...needed.values()].flat().filter(key => !known.has(key));
        const missing = new Set(await this.withoutExisting(others, trx));
        return records.flatMap(({ key }) => {
            const missingKeys = (needed.get(key) ?? []).filter(container => missing.has(container));
            return missingKeys.length > 0 ? [{ key, missingKeys }] : [];
        });
    }

    /*
     * Without its model nobody could see it. A model without a note can still arrive, and `followUp` then
     * gives its entries their search rows.
     */
    protected override findUnsupported(
        records: TenantDataRecord<StoredEntryData>[],
        { absentModels }: Prepared
    ): RefusedRecord[] {
        return records.flatMap(({ key, data }) => {
            const reason = absentModels.get(data.modelId)?.explainAbsence();
            return reason ? [RefusedRecord[reason](key)] : [];
        });
    }

    protected override async findLoops(
        trx: Knex.Transaction,
        records: TenantDataRecord<StoredEntryData>[]
    ): Promise<string[]> {
        const entries = records.map(record => record.data);
        const loops = await this.findContainerLoops(entries, { db: trx, lock: true });
        return loops.flatMap(loop => loop.refusedKeys);
    }

    protected override async afterChange(
        trx: Knex.Transaction,
        { written, addedKeys, deletedKeys, isCatchUp }: WrittenChanges<StoredEntryData>,
        { models }: Prepared
    ): Promise<void> {
        const idsByModel = new Map<string, string[]>();
        const changed = [
            ...written.map(({ modelId, entryId }) => ({ modelId, entryId })),
            ...deletedKeys.map(EntryKey.parse)
        ];
        for (const { modelId, entryId } of changed) {
            idsByModel.set(modelId, [...(idsByModel.get(modelId) ?? []), entryId]);
        }
        const added = addedKeys.map(EntryKey.parse);
        for (const [modelId, entryIds] of idsByModel) {
            const model = models.get(modelId);
            if (!model) {
                this.logger.warn(
                    `Copied ${entryIds.length} entries of model "${modelId}", which no longer exists. They can't be listed or searched.`
                );
                continue;
            }
            if (isCatchUp || !this.refreshedModels.has(modelId)) {
                this.scopes.forget(model);
                this.refreshedModels.add(modelId);
            }
            if (isCatchUp) {
                const addedIds = added
                    .filter(key => key.modelId === modelId)
                    .map(key => key.entryId);
                await this.indexer.syncCaughtUpEntries(trx, model, { entryIds, addedIds });
            } else {
                await this.indexer.syncSearchRows(trx, model, entryIds);
            }
        }
    }

    private toRows(entry: StoredEntryData): EntryRow[] {
        const tenant = this.scopeTenant.getId();
        const revisions = StoredEntry.from(entry).toRevisions();
        return revisions.map(revision => EntryRow.fromStored(revision, tenant));
    }

    private async listOutdated(after: string | null): Promise<string[]> {
        const pages = await Promise.all(
            this.containers.map(containers => {
                return containers.listOutdated({ after, limit: FOLLOW_UP_BATCH });
            })
        );
        return [...new Set(pages.flat())].sort().slice(0, FOLLOW_UP_BATCH);
    }

    /* `data` is text until it's stored. */
    private parseRows(rows: IEntryRow[]): unknown {
        return rows.map(row => ({
            ...row,
            data: typeof row.data === "string" ? JSON.parse(row.data) : row.data
        }));
    }

    /* By the key of the entry that is in them. */
    private async getContainers(entries: StoredEntryData[]): Promise<Map<string, string[]>> {
        const needed = new Map<string, string[]>();
        for (const containers of this.containers) {
            for (const [key, containerKeys] of await containers.getContainers(entries)) {
                needed.set(key, [...(needed.get(key) ?? []), ...containerKeys]);
            }
        }
        return needed;
    }

    private async findContainerLoops(
        entries: StoredEntryData[],
        options?: EntryContainers.FindLoopsOptions
    ): Promise<EntryContainers.Loop[]> {
        const loops: EntryContainers.Loop[] = [];
        for (const containers of this.containers) {
            loops.push(...(await containers.findLoops(entries, options)));
        }
        return loops;
    }

    private async withoutExisting(keys: string[], db: Knex = this.knex.client): Promise<string[]> {
        const uniqueKeys = [...new Set(keys)];
        if (uniqueKeys.length === 0) {
            return [];
        }
        const existing = new Set(
            await this.tenantEntries.pickExisting(uniqueKeys.map(EntryKey.parse), db)
        );
        return uniqueKeys.filter(key => !existing.has(key));
    }

    /* The revisions that these entries no longer have. */
    private async deleteOtherRevisions(
        trx: Knex.Transaction,
        entries: StoredEntryData[]
    ): Promise<void> {
        const keys = entries.map(({ modelId, entryId }) => EntryKey.create(modelId, entryId));
        // With their models: entries of two models can have the same id, and then so do their revisions.
        const kept = entries.flatMap(({ modelId, revisions }) => {
            return revisions.map(({ data }) => ({ modelId, id: data.id }));
        });
        const modelIds = SqlFragment.textArray(kept.map(({ modelId }) => modelId));
        const ids = SqlFragment.textArray(kept.map(({ id }) => id));
        await this.deleteRows(
            trx,
            keys,
            `AND NOT EXISTS (
                 SELECT 1 FROM unnest(${modelIds.sql}, ${ids.sql}) AS kept (model_id, id)
                 WHERE kept.model_id = stored.model_id AND kept.id = stored.id
             )`,
            [...modelIds.bindings, ...ids.bindings]
        );
    }

    /* Entry by entry, as `TenantEntries.readRows` does it. `condition` is about a row of `stored`. */
    private async deleteRows(
        trx: Knex.Transaction,
        keys: EntryKey[],
        condition: string,
        bindings: unknown[] = []
    ): Promise<void> {
        const { entries: table } = this.schema.getTables();
        const modelIds = SqlFragment.textArray(keys.map(key => key.modelId));
        const entryIds = SqlFragment.textArray(keys.map(key => key.entryId));
        const rows = new SqlFragment(
            `SELECT found.ctid
             FROM unnest(${modelIds.sql}, ${entryIds.sql}) AS copied (model_id, entry_id)
             CROSS JOIN LATERAL (
                 SELECT stored.ctid FROM "${table}" AS stored
                 WHERE tenant = ? AND model_id = copied.model_id AND entry_id = copied.entry_id
                 ${condition}
                 ORDER BY version OFFSET 0
             ) found`,
            [...modelIds.bindings, ...entryIds.bindings, this.scopeTenant.getId(), ...bindings]
        );
        await trx.raw(
            `DELETE FROM "${table}" WHERE ctid = ANY(ARRAY(${rows.sql}))`,
            rows.rawBindings()
        );
    }
}

export const PgEntriesWriter = TenantDataWriter.createImplementation({
    implementation: PgEntriesWriterImpl,
    dependencies: [
        KnexClient,
        CopiedRecords,
        PgSchema,
        TenantEntries,
        [EntryContainers, { multiple: true }],
        ScopeRegistry,
        SearchIndexer,
        ModelsFetcher,
        ModelCache,
        ScopeTenant,
        Logger
    ]
});
