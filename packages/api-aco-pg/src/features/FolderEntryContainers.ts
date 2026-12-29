import type { Knex } from "knex";
import { FOLDER_MODEL_ID } from "@webiny/api-aco/domain/folder/folder.model.js";
import { FolderModelProvider } from "@webiny/api-aco/domain/folder/abstractions.js";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { PgTextArray } from "@webiny/api-core-sql/query/PgTextArray.js";
import type { RecordUse } from "@webiny/api-core-sql/tenantCopy/PgTenantDataWriter.js";
import { EntryKey } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { StoredEntry } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import type { StoredEntryData } from "@webiny/api-headless-cms/domain/tenantCopy/index.js";
import { CmsStorageModelProvider } from "@webiny/api-headless-cms/features/shared/abstractions.js";
import { EntryRow } from "@webiny/api-headless-cms-pg/domain/EntryRow.js";
import type { IEntryRow } from "@webiny/api-headless-cms-pg/domain/EntryRow.js";
import { PgSchema } from "@webiny/api-headless-cms-pg/features/schema/abstractions.js";
import { EntryContainers } from "@webiny/api-headless-cms-pg/features/tenantCopy/abstractions.js";
import { FolderCatalog } from "~/catalog/FolderCatalog.js";
import { FolderMoves } from "~/domain/FolderMoves.js";
import type { FolderParents } from "~/domain/FolderMoves.js";
import { ParentFolderId } from "~/domain/ParentFolderId.js";

/* What is in a folder. Only an entry of the batch is named, so there are few rows for any folder. */
type FiledEntryRow = { folder_id: string } & (
    | { model_id: string; entry_id: string }
    | { model_id: null; entry_id: null }
);

/* Folders have the permissions of what is in them. */
class FolderEntryContainersImpl implements EntryContainers.Interface {
    public constructor(
        private readonly catalog: FolderCatalog.Interface,
        private readonly folderModelProvider: FolderModelProvider.Interface,
        private readonly storageModelProvider: CmsStorageModelProvider.Interface,
        private readonly schema: PgSchema.Interface,
        private readonly scopeTenant: ScopeTenant.Interface
    ) {}

    public async getContainers(entries: StoredEntryData[]): Promise<Map<string, string[]>> {
        const model = this.storageModelProvider.getModel(await this.folderModelProvider.get());
        const containers = new Map<string, string[]>();
        for (const entry of entries) {
            const data = StoredEntry.from(entry).latest?.data as IEntryRow["data"] | undefined;
            if (!data) {
                continue;
            }
            const folderIds = [data.location?.folderId];
            if (entry.modelId === FOLDER_MODEL_ID) {
                folderIds.push(EntryRow.toEntry({ data }, model).values.parentId);
            }
            const key = EntryKey.create(entry.modelId, entry.entryId).toString();
            containers.set(
                key,
                folderIds.flatMap(id => {
                    const parent = ParentFolderId.parse(id);
                    return parent ? [this.toKey(parent.value)] : [];
                })
            );
        }
        return containers;
    }

    public async findLoops(
        entries: StoredEntryData[],
        options?: EntryContainers.FindLoopsOptions
    ): Promise<EntryContainers.Loop[]> {
        const folders = entries.filter(entry => entry.modelId === FOLDER_MODEL_ID);
        if (folders.length === 0) {
            return [];
        }
        const folderModel = await this.folderModelProvider.get();
        const model = this.storageModelProvider.getModel(folderModel);
        const moves: FolderParents = new Map();
        for (const folder of folders) {
            const data = StoredEntry.from(folder).latest?.data as IEntryRow["data"] | undefined;
            if (data) {
                const { parentId } = EntryRow.toEntry({ data }, model).values;
                moves.set(folder.entryId, ParentFolderId.parse(parentId)?.value ?? null);
            }
        }
        const parentIds = [...moves.values()].filter(id => id !== null);
        const ids = [...new Set([...moves.keys(), ...parentIds])];
        const current = await this.catalog.readParents(folderModel, ids, options);
        return FolderMoves.from(moves, current)
            .findLoops()
            .map(({ ids, refusedIds }) => ({
                keys: ids.map(id => this.toKey(id)),
                refusedKeys: refusedIds.map(id => this.toKey(id))
            }));
    }

    public async listContained(keys: string[]): Promise<string[]> {
        const ids = this.pickFolderIds(keys);
        if (ids.length === 0) {
            return [];
        }
        const folderModel = await this.folderModelProvider.get();
        const descendants = await this.catalog.listDescendantIds(folderModel, ids);
        return descendants.map(id => this.toKey(id));
    }

    /* A folder has the slugs of all folders above it in its `path`. */
    public async listOutdated({
        after,
        limit
    }: EntryContainers.ListOutdatedParams): Promise<string[]> {
        const ids = await this.catalog.listOutdatedPathIds(await this.folderModelProvider.get(), {
            after: after === null ? null : EntryKey.parse(after).entryId,
            limit
        });
        return ids.map(id => this.toKey(id));
    }

    public async updateOutdated(trx: Knex.Transaction, key: string): Promise<void> {
        const [id] = this.pickFolderIds([key]);
        if (id) {
            await this.catalog.updatePath(trx, await this.folderModelProvider.get(), id);
        }
    }

    public async findUses(
        trx: Knex.Transaction,
        keys: string[],
        batchKeys: string[]
    ): Promise<RecordUse[]> {
        const ids = this.pickFolderIds(keys);
        if (ids.length === 0) {
            return [];
        }
        const folderModel = await this.folderModelProvider.get();
        const batchFolderIds = this.pickFolderIds(batchKeys);
        const children = await this.catalog.listChildren(trx, folderModel, ids, batchFolderIds);
        const folders = children.map(({ parentId, id }) => ({
            key: this.toKey(parentId),
            by: id && this.toKey(id)
        }));

        // Folder by folder in the entries table's index on the folder, because the batch's entries are
        // locked meanwhile. With one condition for all folders, Postgres reads all entries of a tenant
        // that its statistics don't know yet. `OFFSET 0` keeps the lookup as is.
        const { entries } = this.schema.getTables();
        const batch = batchKeys.map(EntryKey.parse);
        const result = await trx.raw<{ rows: FiledEntryRow[] }>(
            `SELECT DISTINCT filed.folder_id, b.model_id, b.entry_id
             FROM (
                 SELECT folder.id AS folder_id, e.model_id, e.entry_id
                 FROM unnest(?::text[]) AS folder (id)
                 CROSS JOIN LATERAL (
                     SELECT model_id, entry_id FROM "${entries}"
                     WHERE tenant = ? AND is_latest AND data->'location'->>'folderId' = folder.id
                     OFFSET 0
                 ) e
             ) filed
             LEFT JOIN unnest(?::text[], ?::text[]) AS b (model_id, entry_id)
                 ON b.model_id = filed.model_id AND b.entry_id = filed.entry_id`,
            [
                PgTextArray.of(ids),
                this.scopeTenant.getId(),
                PgTextArray.of(batch.map(key => key.modelId)),
                PgTextArray.of(batch.map(key => key.entryId))
            ]
        );
        const filed = result.rows.map(({ folder_id, model_id, entry_id }) => ({
            key: this.toKey(folder_id),
            by: model_id === null ? null : EntryKey.create(model_id, entry_id).toString()
        }));
        return [...folders, ...filed];
    }

    private pickFolderIds(keys: string[]): string[] {
        return keys
            .map(EntryKey.parse)
            .filter(({ modelId }) => modelId === FOLDER_MODEL_ID)
            .map(({ entryId }) => entryId);
    }

    private toKey(folderId: string): string {
        return EntryKey.create(FOLDER_MODEL_ID, folderId).toString();
    }
}

export const FolderEntryContainers = EntryContainers.createImplementation({
    implementation: FolderEntryContainersImpl,
    dependencies: [
        FolderCatalog,
        FolderModelProvider,
        CmsStorageModelProvider,
        PgSchema,
        ScopeTenant
    ]
});
